/**
 * LAMB Creator Interface library endpoints.
 *
 * A library keeps documents as text; it does not make them searchable. A file reaches
 * a knowledge base in two steps: it is imported into a library ({@link importFile})
 * and the resulting item is added to the base (`addDocuments` in `knowledge-bases.ts`).
 */
import { NetworkError } from './errors';
import { lambJson, lambStream } from './http';
import { t } from '../i18n/index.svelte';
import type {
  LambImportPlugin,
  LambImportResult,
  LambLibrary,
  LambLibraryItem,
} from '../types';

/** The libraries the user can add documents to: their own and those shared with them. */
export async function fetchLibraries(serverUrl: string, token: string): Promise<LambLibrary[]> {
  const { libraries } = await lambJson<{ libraries: LambLibrary[] }>(
    `${serverUrl}/creator/libraries`,
    { token, errorMessage: t('library.loadFailed') },
  );
  return libraries;
}

/**
 * Creates a library owned by the user. Names are unique in the whole organization, not
 * per user: rejects with a `LambHttpError` of status 409 when someone already has it.
 */
export async function createLibrary(
  serverUrl: string,
  token: string,
  library: { name: string; description?: string },
): Promise<LambLibrary> {
  const created = await lambJson<LambLibrary>(`${serverUrl}/creator/libraries`, {
    method: 'POST',
    json: { name: library.name, description: library.description ?? '' },
    token,
    errorMessage: t('library.createFailed'),
  });
  // Only the list says whose each library is.
  return { ...created, is_owner: true };
}

/**
 * The file types the server can import, as lower-case extensions without the dot. LAMB
 * chooses how to convert each file, so this is all there is to know about its plugins.
 */
export async function fetchImportableExtensions(
  serverUrl: string,
  token: string,
): Promise<Set<string>> {
  const { plugins } = await lambJson<{ plugins: LambImportPlugin[] }>(
    `${serverUrl}/creator/libraries/plugins`,
    { token, errorMessage: t('library.typesLoadFailed') },
  );
  return new Set(
    plugins
      .filter((plugin) => plugin.supported_source_types.includes('file'))
      .flatMap((plugin) => plugin.supported_file_types ?? [])
      .map((type) => type.toLowerCase().replace(/^\*?\./, '')),
  );
}

/** A file to import into a library, and where it comes from. */
export interface ImportFileRequest {
  file: Blob;
  /** With its extension: LAMB takes the file type from it. */
  filename: string;
  /** Page the file comes from (the Moodle activity): what answers link to. */
  sourceUrl: string;
}

/**
 * Uploads a file to a library, which converts it to text in the background. A file the
 * library already has is not duplicated: its item is returned, with `already_present`.
 * Rejects with a `RateLimitError` when there have been too many imports lately.
 */
export async function importFile(
  serverUrl: string,
  token: string,
  libraryId: string,
  { file, filename, sourceUrl }: ImportFileRequest,
): Promise<LambImportResult> {
  const body = new FormData();
  // As a File, so its name travels with it everywhere (not every FormData applies the
  // third argument of `append`).
  body.append('file', new File([file], filename, { type: file.type }));
  body.append('source_url', sourceUrl);

  const errorMessage = t('library.importFailed', { filename });
  const result = await lambJson<Partial<LambImportResult>>(
    `${serverUrl}/creator/libraries/${encodeURIComponent(libraryId)}/upload`,
    { method: 'POST', body, token, errorMessage },
  );
  // Without its id the document cannot be added to a knowledge base.
  if (!result.item_id) throw new Error(errorMessage);
  return { item_id: result.item_id, already_present: result.already_present ?? false };
}

/** One document of a library. The only answer that says where the document comes from. */
export function fetchLibraryItem(
  serverUrl: string,
  token: string,
  libraryId: string,
  itemId: string,
): Promise<LambLibraryItem> {
  return lambJson<LambLibraryItem>(
    `${serverUrl}/creator/libraries/${encodeURIComponent(libraryId)}/items/${encodeURIComponent(itemId)}`,
    { token, errorMessage: t('library.itemLoadFailed') },
  );
}

/** The documents of a library, without where they come from. */
export async function fetchLibraryItems(
  serverUrl: string,
  token: string,
  libraryId: string,
): Promise<Pick<LambLibraryItem, 'id' | 'title' | 'original_filename'>[]> {
  const items: Pick<LambLibraryItem, 'id' | 'title' | 'original_filename'>[] = [];
  for (;;) {
    const page = await lambJson<{ items: typeof items; total: number }>(
      `${serverUrl}/creator/libraries/${encodeURIComponent(libraryId)}/items?limit=100&offset=${items.length}`,
      { token, errorMessage: t('library.itemLoadFailed') },
    );
    items.push(...page.items);
    if (page.items.length === 0 || items.length >= page.total) return items;
  }
}

/** The file a document was imported from, by its `original` permalink. */
export async function fetchOriginalFile(
  serverUrl: string,
  token: string,
  permalink: string,
): Promise<Blob> {
  const path = permalink.split('/').map(encodeURIComponent).join('/');
  const response = await lambStream(`${serverUrl}${path}`, {
    token,
    errorMessage: t('library.itemLoadFailed'),
  });
  return response.blob().catch(() => {
    throw new NetworkError();
  });
}
