/**
 * Opens the documents a reply cites. A citation has the name the model wrote, so the
 * document is looked for by name in the knowledge bases of the assistant.
 */
import { ragCollectionIds } from '../api/assistants';
import { SessionExpiredError } from '../api/errors';
import { fetchKnowledgeBase } from '../api/knowledge-bases';
import { fetchLibraryItem, fetchLibraryItems, fetchOriginalFile } from '../api/libraries';
import { t } from '../i18n/index.svelte';
import type { CitedSource } from './sources';
import type { LambAssistant, LambKnowledgeBaseDocument, LambSession } from '../types';

/** What to do with a document: open an address, or save a file if it has a `filename`. */
interface Opened {
  url: string;
  filename: string | null;
  /** Whether the address leads to a PDF, which can be opened at a page. */
  isPdf: boolean;
}

export class CitedDocuments {
  /** Those already looked for, by the id of the document. */
  #opened = new Map<string, Opened>();

  /**
   * Opens a cited document in a new tab, a PDF at its page. The extension is used along
   * with Moodle, so it opens the activity the document was taken from; if LAMB does not
   * know it, the copy LAMB keeps. Copies the browser does not show are downloaded.
   */
  async open(
    session: LambSession,
    assistant: LambAssistant,
    source: CitedSource,
  ): Promise<void> {
    let opened: Opened;
    try {
      const document = await findDocument(session, assistant, source.title);
      if (!document) throw new Error(t('chat.sourceNotFound', { name: source.title }));
      opened =
        this.#opened.get(document.item_id) ?? (await this.#prepare(session, document));
    } catch (error) {
      // The link the reply gives, if any, is better than nothing.
      if (!source.url || error instanceof SessionExpiredError) throw error;
      opened = { url: source.url, filename: null, isPdf: false };
    }
    if (opened.filename) return save(opened.url, opened.filename);
    const page = opened.isPdf ? firstPage(source.detail) : null;
    await browser.tabs.create({ url: page ? atPage(opened.url, page) : opened.url });
  }

  /** Frees the files. Tabs that show one keep it until they are reloaded. */
  dispose(): void {
    for (const { url } of this.#opened.values()) if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    this.#opened.clear();
  }

  async #prepare(
    { serverUrl, token }: LambSession,
    { library_id, item_id }: LambKnowledgeBaseDocument,
  ): Promise<Opened> {
    const item = await fetchLibraryItem(serverUrl, token, library_id, item_id);
    const name = item.original_filename ?? item.title;
    const isPdf = /\.pdf$/i.test(name);
    let opened: Opened;
    if (/^https?:/i.test(item.source_url ?? '')) {
      opened = { url: item.source_url!, filename: null, isPdf };
    } else {
      const original = item.metadata?.permalinks?.original;
      if (!original) throw new Error(t('chat.sourceFailed'));
      const file = await fetchOriginalFile(serverUrl, token, original);
      const type = shownAs(name);
      const blob = new Blob([file], { type: type ?? 'application/octet-stream' });
      opened = { url: URL.createObjectURL(blob), filename: type ? null : name, isPdf };
    }
    this.#opened.set(item_id, opened);
    return opened;
  }
}

/**
 * The address of a PDF at one of its pages. Moodle may show a file inside a page of its
 * own, where the number is lost: `redirect` makes it go to the file, and the browser
 * keeps the number on the way.
 */
function atPage(address: string, page: number): string {
  const url = new URL(address);
  if (url.pathname.endsWith('/mod/resource/view.php')) url.searchParams.set('redirect', '1');
  if (!url.hash) url.hash = `page=${page}`;
  return url.href;
}

/**
 * The type to show a file as, or null to download it. Only those that cannot run anything:
 * a page opened from here would have the permissions of the extension.
 */
function shownAs(filename: string): string | null {
  if (/\.pdf$/i.test(filename)) return 'application/pdf';
  if (/\.(?:txt|md|csv)$/i.test(filename)) return 'text/plain;charset=utf-8';
  return null;
}

async function findDocument(
  { serverUrl, token }: LambSession,
  assistant: LambAssistant,
  title: string,
): Promise<LambKnowledgeBaseDocument | null> {
  const bases = await settled(
    ragCollectionIds(assistant).map((id) => fetchKnowledgeBase(serverUrl, token, id)),
  );
  const documents = bases.flatMap((base) => base.documents ?? []);
  const wanted = comparable(title);

  // The model is told the name of the file; the title is another if it was renamed.
  const libraries = [...new Set(documents.map(({ library_id }) => library_id))];
  const items = (
    await settled(libraries.map((id) => fetchLibraryItems(serverUrl, token, id)))
  ).flat();
  const filenames = new Map(items.map(({ id, original_filename }) => [id, original_filename]));
  const byName = (matches: (name: string) => boolean) =>
    documents.filter((document) =>
      [filenames.get(document.item_id), document.title].some(
        (name) => name && matches(comparable(name)),
      ),
    );

  const [exact] = byName((name) => name === wanted);
  if (exact) return exact;
  // Written with a word too many, or without the first ones: only if it can be no other.
  const similar = byName((name) => name.endsWith(` ${wanted}`) || wanted.endsWith(` ${name}`));
  return similar.length === 1 ? similar[0]! : null;
}

/** Those that could be read. It fails only if none could, or if the session has ended. */
async function settled<T>(requests: Promise<T>[]): Promise<T[]> {
  const results = await Promise.allSettled(requests);
  const failures = results.flatMap((result) =>
    result.status === 'rejected' ? [result.reason as unknown] : [],
  );
  const expired = failures.find((reason) => reason instanceof SessionExpiredError);
  if (expired || (failures.length > 0 && failures.length === results.length))
    throw expired ?? failures[0];
  return results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
}

/** Models sometimes write a name with other spaces or capitals. */
const comparable = (name: string) => name.normalize('NFC').toLowerCase().replace(/[\s_]+/g, ' ').trim();

/** The first page of "pp. 4–7", "12. or." or "3"; null if it says something else. */
export function firstPage(detail: string | null): number | null {
  if (!detail) return null;
  const isPages =
    /^[\d\s,–-]+$/.test(detail) ||
    /(?<!\p{L})(?:pp?|p[aáà]gs?|p[aáà]ginas?|p[aà]gin[ae]s?|pages?|orr?|orriak?|orrialdeak?)(?!\p{L})/iu.test(
      detail,
    );
  const page = isPages ? Number(/\d+/.exec(detail)?.[0]) : 0;
  return page > 0 ? page : null;
}

function save(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
}
