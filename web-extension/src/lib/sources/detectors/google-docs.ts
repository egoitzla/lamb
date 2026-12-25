/**
 * Detector of Google Docs, Sheets and Slides anyone with the link can open. Google
 * exports them to Office files, which keep the headings, tables and slides that a PDF
 * would lose when LAMB turns it into Markdown.
 *
 * They are downloaded without the user's Google session, so what LAMB gets does not
 * depend on the account open in the browser.
 *
 * Not taken: documents "published to the web" (`/d/e/…/pub`), which have no export,
 * Google Forms, and files or folders of Drive.
 */
import { filenameFor, filenameFromHeader } from '../files';
import { siteAnswers } from '../outside-http';
import {
  SourceError,
  type Acquired,
  type ExpectedFile,
  type LinkTarget,
  type SourceDetector,
  type Target,
} from '../types';

const FORMATS = {
  document: { extension: 'docx', path: 'export?format=docx' },
  spreadsheets: { extension: 'xlsx', path: 'export?format=xlsx' },
  presentation: { extension: 'pptx', path: 'export/pptx' },
} as const;

export interface GoogleDocument {
  type: keyof typeof FORMATS;
  id: string;
  /** Extra key in the links of some documents shared before 2021. */
  resourceKey: string | null;
}

/**
 * The document a link points to, or null if it is not one that can be exported.
 * Takes the forms the address may have: `/document/d/<id>/edit`,
 * `/document/u/1/d/<id>` (another account), `/a/<domain>/document/d/<id>` (Workspace).
 */
export function parseGoogleUrl(rawUrl: string): GoogleDocument | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  if (url.hostname !== 'docs.google.com') return null;
  // Real ids are long; this leaves out the `e` of the published ones (`/d/e/…`).
  const match =
    /^(?:\/a\/[^/]+)?\/(document|spreadsheets|presentation)(?:\/u\/\d+)?\/d\/([\w-]{20,})(?:\/|$)/.exec(
      url.pathname,
    );
  if (!match) return null;
  return {
    type: match[1] as GoogleDocument['type'],
    id: match[2]!,
    resourceKey: url.searchParams.get('resourcekey'),
  };
}

/** Where Google serves the document as an Office file. */
export function exportUrl({ type, id, resourceKey }: GoogleDocument): string {
  const url = new URL(`https://docs.google.com/${type}/d/${id}/${FORMATS[type].path}`);
  if (resourceKey) url.searchParams.set('resourcekey', resourceKey);
  return url.href;
}

function documentOf(target: Target): GoogleDocument | null {
  return target.type === 'link' ? parseGoogleUrl(target.url) : null;
}

async function fetchExport(url: string, method: 'GET' | 'HEAD'): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, { method, credentials: 'omit', redirect: 'follow' });
  } catch {
    throw new SourceError(
      (await siteAnswers(url, 'omit')) ? 'not-available' : 'network',
    );
  }
  // 403 also when the owner does not let viewers download it.
  if (response.status === 401 || response.status === 403) {
    throw new SourceError('not-available');
  }
  if (response.status === 404 || response.status === 410) {
    throw new SourceError('not-found');
  }
  if (!response.ok) throw new SourceError('unexpected-response');
  return response;
}

/** The exported file: the title of the document in Google, or else the activity's name. */
function exportedFile(document: GoogleDocument, target: LinkTarget, response: Response) {
  const { extension } = FORMATS[document.type];
  const name = filenameFromHeader(response.headers.get('content-disposition')) ?? target.title;
  return { filename: filenameFor(name, extension), extension };
}

export const googleDocsDetector = {
  kind: 'google-docs',
  name: 'Google',
  // Its owner may also have turned downloads off.
  failureMessages: { 'not-available': 'source.google-docs.not-available' },
  // As for the Office files stored in Moodle.
  preferredPlugins: ['markitdown_ingest'],
  allowFallback: true,

  accepts(target: Target): boolean {
    return documentOf(target) !== null;
  },

  /** Asks Google for the title; it also tells whether the document is public. */
  async expectedFile(target: Target): Promise<ExpectedFile | null> {
    const document = documentOf(target);
    if (!document || target.type !== 'link') return null;
    return exportedFile(document, target, await fetchExport(exportUrl(document), 'HEAD'));
  },

  async acquire(target: Target): Promise<Acquired> {
    const document = documentOf(target);
    if (!document || target.type !== 'link') throw new SourceError('unexpected-response');

    const response = await fetchExport(exportUrl(document), 'GET');
    let blob: Blob;
    try {
      blob = await response.blob();
    } catch {
      throw new SourceError('network');
    }
    // A page of Google (an error, a notice) instead of the file.
    if (blob.type.startsWith('text/html')) throw new SourceError('unexpected-response');
    return {
      type: 'file',
      blob,
      filename: exportedFile(document, target, response).filename,
      mime: blob.type || 'application/octet-stream',
    };
  },
} as const satisfies SourceDetector;
