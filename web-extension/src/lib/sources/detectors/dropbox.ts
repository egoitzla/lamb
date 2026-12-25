/**
 * Detector of files shared with a public Dropbox link. `dl=1` makes Dropbox serve the
 * file instead of its preview page (https://help.dropbox.com/share/force-download).
 *
 * They are downloaded without the user's Dropbox session, so what LAMB gets does not
 * depend on the account open in the browser. Shared folders are not taken.
 */
import { FILE_EXTENSIONS, filenameFor } from '../files';
import { extensionOf } from '../resolvers/resource';
import {
  SourceError,
  type Acquired,
  type ExpectedFile,
  type SourceDetector,
  type Target,
} from '../types';

const HOSTS = ['www.dropbox.com', 'dropbox.com', 'dl.dropboxusercontent.com'];

export interface DropboxFile {
  /** Where Dropbox serves the file. */
  downloadUrl: string;
  /** Its name in Dropbox, as the link has it (newer links write `-` for spaces). */
  filename: string;
  /** Lower case, without the dot; empty if the file has none. */
  extension: string;
}

/**
 * The file a link points to, or null if it is not a shared file. Takes the current
 * links (`/scl/fi/<id>/<name>?rlkey=…`) and the older ones (`/s/<id>/<name>`).
 */
export function parseDropboxUrl(rawUrl: string): DropboxFile | null {
  let url: URL;
  let filename: string;
  try {
    url = new URL(rawUrl);
    const match = /^\/(?:scl\/fi|s)\/\w+\/([^/]+)\/?$/.exec(url.pathname);
    if (!HOSTS.includes(url.hostname) || !match) return null;
    filename = decodeURIComponent(match[1]!);
  } catch {
    return null;
  }
  // Same path in every host; the extension only has permission for this one.
  const download = new URL(`https://www.dropbox.com${url.pathname}`);
  // The rest of the query is kept: `rlkey` is what gives access to the file.
  download.search = url.search;
  download.searchParams.delete('raw');
  download.searchParams.set('dl', '1');
  const extension = extensionOf(filename);
  return {
    downloadUrl: download.href,
    filename: extension ? filenameFor(filename, extension) : filename,
    extension,
  };
}

function fileOf(target: Target): DropboxFile | null {
  return target.type === 'link' ? parseDropboxUrl(target.url) : null;
}

export const dropboxDetector = {
  kind: 'dropbox',
  // As for the same files stored in Moodle.
  preferredPlugins: ['markitdown_ingest', 'simple_ingest'],
  allowFallback: true,

  accepts(target: Target): boolean {
    const file = fileOf(target);
    return file !== null && FILE_EXTENSIONS.includes(file.extension);
  },

  async expectedFile(target: Target): Promise<ExpectedFile | null> {
    const file = fileOf(target);
    return file && { filename: file.filename, extension: file.extension };
  },

  async acquire(target: Target): Promise<Acquired> {
    const file = fileOf(target);
    if (!file) throw new SourceError('dropbox-unexpected-response');

    let response: Response;
    let blob: Blob;
    try {
      response = await fetch(file.downloadUrl, { credentials: 'omit', redirect: 'follow' });
      blob = await response.blob();
    } catch {
      throw new SourceError('dropbox-network');
    }
    if ([401, 403, 404, 410].includes(response.status)) {
      throw new SourceError('dropbox-not-available');
    }
    if (!response.ok) throw new SourceError('dropbox-unexpected-response');
    // For a file that is private or gone, Dropbox answers 200 with a page that says so.
    // Files, HTML ones too, come as `application/binary`.
    if (blob.type.startsWith('text/html')) throw new SourceError('dropbox-not-available');

    return {
      type: 'file',
      blob,
      filename: file.filename,
      mime: blob.type || 'application/octet-stream',
    };
  },
} as const satisfies SourceDetector;
