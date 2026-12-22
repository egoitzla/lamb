/**
 * Detector of files stored in Moodle: it downloads them with the user's Moodle
 * session. One detector for every file type: a PDF and a PPTX are downloaded the
 * same way, so a type is supported by adding its extension to the list.
 */
import { fetchFromMoodle } from '../moodle-http';
import {
  SourceError,
  type Acquired,
  type ExpectedFile,
  type SourceDetector,
  type Target,
} from '../types';

/**
 * File types this detector takes, by extension: those an ingestion plugin of LAMB's
 * KB server accepts (`markitdown_ingest`, `simple_ingest`…). Old binary Office files
 * (`doc`, `ppt`) and OpenDocument ones (`odt`, `ods`, `odp`) are left out: no plugin
 * reads them yet. Add one here to support it.
 */
export const MOODLE_FILE_EXTENSIONS: readonly string[] = [
  // Text and PDF
  'pdf',
  'txt',
  'md',
  'csv',
  'html',
  // Microsoft Office
  'docx',
  'xlsx',
  'xls',
  'pptx',
];

export const moodleFileDetector = {
  kind: 'moodle-file',
  // MarkItDown turns PDF and Office files into Markdown before chunking; the simple
  // plugin only reads plain text. LAMB's own Moodle import picks them the same way.
  preferredPlugins: ['markitdown_ingest', 'simple_ingest'],
  allowFallback: true,

  accepts(target: Target): boolean {
    return target.type === 'file' && MOODLE_FILE_EXTENSIONS.includes(target.extension);
  },

  expectedFile(target: Target): ExpectedFile | null {
    if (target.type !== 'file') return null;
    return { filename: target.filename, extension: target.extension };
  },

  async acquire(target: Target): Promise<Acquired> {
    if (target.type !== 'file') throw new SourceError('unexpected-response');

    const response = await fetchFromMoodle(target.url);
    const blob = await response.blob();
    // An HTML page instead of the file: an error or login page Moodle answered with 200.
    if (blob.type.startsWith('text/html')) throw new SourceError('unexpected-response');

    return {
      type: 'file',
      blob,
      filename: target.filename,
      mime: blob.type || target.mime || 'application/octet-stream',
    };
  },
} as const satisfies SourceDetector;
