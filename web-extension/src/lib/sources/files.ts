/** What the detectors of files share: the types LAMB takes, and how to name them. */

/**
 * File types LAMB can take, by extension: those an ingestion plugin of its KB server
 * accepts (`markitdown_ingest`, `simple_ingest`…). Old binary Office files (`doc`,
 * `ppt`) and OpenDocument ones (`odt`, `ods`, `odp`) are left out: no plugin reads
 * them yet. Add one here to support it, wherever the file is stored.
 */
export const FILE_EXTENSIONS: readonly string[] = [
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

/**
 * The name of an activity as a file name: `Unit 1: intro` → `Unit 1 intro.docx`. For
 * content outside Moodle: it is known before downloading, and what the teacher sees.
 */
export function filenameFor(title: string, extension: string): string {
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
