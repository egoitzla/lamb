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
import {
  SourceError,
  type Acquired,
  type ExpectedFile,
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

/** The activity name as a file name: `Unit 1: intro` → `Unit 1 intro.docx`. */
function filenameFor(title: string, extension: string): string {
  const name = title
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
    .trim();
  const suffix = `.${extension}`;
  if (name.toLowerCase().endsWith(suffix)) return name;
  return `${name || 'document'}${suffix}`;
}

function documentOf(target: Target): GoogleDocument | null {
  return target.type === 'link' ? parseGoogleUrl(target.url) : null;
}

/**
 * Why a request failed without an answer. For a document that is not public Google
 * redirects to its login page, which the extension cannot read, and that looks the
 * same as having no connection. Without following the redirect, the first one answers.
 */
async function unansweredReason(url: string): Promise<'google-not-public' | 'google-network'> {
  try {
    await fetch(url, { credentials: 'omit', redirect: 'manual' });
    return 'google-not-public';
  } catch {
    return 'google-network';
  }
}

async function fetchExport(url: string): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, { credentials: 'omit', redirect: 'follow' });
  } catch {
    throw new SourceError(await unansweredReason(url));
  }
  // 403 also when the owner does not let viewers download it.
  if (response.status === 401 || response.status === 403) {
    throw new SourceError('google-not-public');
  }
  if (response.status === 404 || response.status === 410) {
    throw new SourceError('google-not-found');
  }
  if (!response.ok) throw new SourceError('google-unexpected-response');
  return response;
}

export const googleDocsDetector = {
  kind: 'google-docs',
  // As for the Office files stored in Moodle.
  preferredPlugins: ['markitdown_ingest'],
  allowFallback: true,

  accepts(target: Target): boolean {
    return documentOf(target) !== null;
  },

  /** Named after the activity: known before downloading, and it is what the teacher sees. */
  expectedFile(target: Target): ExpectedFile | null {
    const document = documentOf(target);
    if (!document || target.type !== 'link') return null;
    const { extension } = FORMATS[document.type];
    return { filename: filenameFor(target.title, extension), extension };
  },

  async acquire(target: Target): Promise<Acquired> {
    const document = documentOf(target);
    const file = this.expectedFile(target);
    if (!document || !file) throw new SourceError('google-unexpected-response');

    const response = await fetchExport(exportUrl(document));
    let blob: Blob;
    try {
      blob = await response.blob();
    } catch {
      throw new SourceError('google-network');
    }
    // A page of Google (an error, a notice) instead of the file.
    if (blob.type.startsWith('text/html')) throw new SourceError('google-unexpected-response');
    return {
      type: 'file',
      blob,
      filename: file.filename,
      mime: blob.type || 'application/octet-stream',
    };
  },
} as const satisfies SourceDetector;
