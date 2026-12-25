/**
 * Detector of files shared from OneDrive. There are two services behind the name:
 *
 * - Accounts of an organisation, in SharePoint: `<org>-my.sharepoint.com` for people
 *   and `<org>.sharepoint.com` for teams, whatever the organisation. A shared
 *   link with `download=1` serves the file, but only with the guest cookie that its
 *   first answer sets, so the requests have to carry cookies. If the user has a
 *   Microsoft session open, it is used too, as when they click the link.
 * - Personal accounts (`1drv.ms`, `onedrive.live.com`), whose files another host
 *   serves for the id and token of the link. No cookies are needed.
 *
 * Links do not say what the file is: its name is asked for. Shared folders are not
 * taken, nor addresses without a share token, which only work for the owner.
 */
import { filenameFor, filenameFromHeader } from '../files';
import { siteAnswers } from '../outside-http';
import { extensionOf } from '../resolvers/resource';
import {
  SourceError,
  type Acquired,
  type ExpectedFile,
  type SourceDetector,
  type Target,
} from '../types';

export interface OneDriveFile {
  downloadUrl: string;
  credentials: 'include' | 'omit';
}

/** `<org>.sharepoint.com`, and not the bare domain or one that only ends like it. */
const SHAREPOINT_HOST = /^[a-z0-9-]+\.sharepoint\.com$/;

/**
 * `/:b:/g/personal/<user>/<token>`: the first letter is the type of file (`f` is a
 * folder) and the second one what the path is of. `r` is left out: it has no token.
 */
const SHARED_PATH = /^\/:(?!f:)[a-z]:\/[gpst]\/(?:[^/]+\/)*[\w-]{20,}\/?$/;

function sharePointFile(url: URL): OneDriveFile | null {
  let path: string | null = null;
  if (SHARED_PATH.test(url.pathname)) {
    path = url.pathname;
  } else {
    // The address the browser shows once a shared link is open; it keeps the token.
    const viewer =
      /^(?:\/:(?!f:)[a-z]:\/r)?\/((?:personal|sites|teams)\/[^/]+)\/_layouts\/15\/onedrive\.aspx$/i.exec(
        url.pathname,
      );
    const token = url.searchParams.get('share');
    if (!viewer || !token || !/^[\w-]{20,}$/.test(token)) return null;
    const [area, name] = viewer[1]!.split('/');
    const scope = { personal: 'g/personal', sites: 's', teams: 't' }[area!.toLowerCase()];
    // `u`, any file: SharePoint does not check the letter.
    path = `/:u:/${scope}/${name}/${token}`;
  }
  return {
    downloadUrl: `https://${url.hostname}${path}?download=1`,
    credentials: 'include',
  };
}

function personalFile(url: URL): OneDriveFile | null {
  const match =
    url.hostname === '1drv.ms'
      ? /^\/(?!f\/)[a-z]\/c\/([0-9a-f]+)\/([\w-]{20,})\/?$/i.exec(url.pathname)
      : /^\/:(?!f:)[a-z]:\/g\/personal\/([0-9a-f]+)\/([\w-]{20,})\/?$/i.exec(url.pathname);
  if (!match) return null;
  const [, account, token] = match;
  return {
    downloadUrl: `https://my.microsoftpersonalcontent.com/personal/${account!.toLowerCase()}/_layouts/15/download.aspx?share=${token}`,
    credentials: 'omit',
  };
}

/** The file a link shares, or null if it is not one that can be downloaded. */
export function parseOneDriveUrl(rawUrl: string): OneDriveFile | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  if (SHAREPOINT_HOST.test(url.hostname)) return sharePointFile(url);
  if (url.hostname === '1drv.ms' || url.hostname === 'onedrive.live.com') return personalFile(url);
  return null;
}

/** The name of the file: from the headers, or else from the address it was served at. */
function nameOf(response: Response): string | null {
  const fromHeader = filenameFromHeader(response.headers.get('content-disposition'));
  if (fromHeader) return fromHeader;
  try {
    return decodeURIComponent(new URL(response.url).pathname.split('/').pop()!) || null;
  } catch {
    return null;
  }
}

async function request(
  target: Target,
  method: 'GET' | 'HEAD',
): Promise<{ response: Response; file: ExpectedFile }> {
  const shared = target.type === 'link' ? parseOneDriveUrl(target.url) : null;
  if (!shared) throw new SourceError('onedrive-unexpected-response');
  const { downloadUrl, credentials } = shared;

  let response: Response;
  try {
    response = await fetch(downloadUrl, { method, credentials, redirect: 'follow' });
  } catch {
    throw new SourceError(
      (await siteAnswers(downloadUrl, credentials)) ? 'onedrive-not-available' : 'onedrive-network',
    );
  }
  if ([401, 403, 404, 410].includes(response.status)) {
    throw new SourceError('onedrive-not-available');
  }
  if (!response.ok) throw new SourceError('onedrive-unexpected-response');

  const name = nameOf(response);
  const extension = name ? extensionOf(name) : '';
  const isPage = response.headers.get('content-type')?.startsWith('text/html');
  // A page of OneDrive (a login, a notice, a viewer) instead of the file.
  if (!name || !extension || extension === 'aspx' || (isPage && !/^html?$/.test(extension))) {
    throw new SourceError('onedrive-not-available');
  }
  return { response, file: { filename: filenameFor(name, extension), extension } };
}

export const oneDriveDetector = {
  kind: 'onedrive',
  // As for the same files stored in Moodle.
  preferredPlugins: ['markitdown_ingest', 'simple_ingest'],
  allowFallback: true,

  accepts(target: Target): boolean {
    return target.type === 'link' && parseOneDriveUrl(target.url) !== null;
  },

  /** Asks OneDrive for the name; it also tells whether the file is available. */
  async expectedFile(target: Target): Promise<ExpectedFile | null> {
    return (await request(target, 'HEAD')).file;
  },

  async acquire(target: Target): Promise<Acquired> {
    const { response, file } = await request(target, 'GET');
    let blob: Blob;
    try {
      blob = await response.blob();
    } catch {
      throw new SourceError('onedrive-network');
    }
    return {
      type: 'file',
      blob,
      filename: file.filename,
      mime: blob.type || 'application/octet-stream',
    };
  },
} as const satisfies SourceDetector;
