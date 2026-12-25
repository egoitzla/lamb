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
 * A name given by another platform as a file name, with its extension:
 * `Unit 1: intro` → `Unit 1 intro.docx`.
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

/**
 * The file name in a `Content-Disposition` header, or null. The encoded form comes
 * first: the plain one may lack spaces and accents.
 */
export function filenameFromHeader(header: string | null): string | null {
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header ?? '')?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded.trim());
    } catch {
      // Badly encoded: use the plain one.
    }
  }
  return /filename="([^"]+)"/i.exec(header ?? '')?.[1] ?? null;
}
