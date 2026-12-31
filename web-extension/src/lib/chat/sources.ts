/**
 * The sources a reply cites. LAMB gives them to the model but does not send them apart,
 * so they are read from what the model writes, usually a last line like
 * "Fuente: [Tema 2](https://…)" or "Iturria: apuntes.pdf, 1–4 or.".
 */
export interface CitedSource {
  title: string;
  url: string | null;
  /** Where in it, as the reply says it, e.g. "1–4 or."; null if it does not. */
  detail: string | null;
}

export interface PlacedSources {
  /** The reply with a {@link placeholder} where each citation was written. */
  body: string;
  /** The sources of each placeholder, by its number. */
  places: CitedSource[][];
  /**
   * Every document cited or named along the reply, once and without its pages, to be
   * listed at the end; empty if the reply already ends with them.
   */
  summary: CitedSource[];
}

/** Characters for private use, which Markdown leaves as they are. */
export const PLACEHOLDER = /\uE000(\d+)\uE001/g;
const placeholder = (index: number) => `\uE000${index}\uE001`;

/** "Sources:" in the languages of the extension, with what may follow on the same line. */
const WORD = '(?:fuentes?|sources?|iturriak?|fonts?)';
const HEADER = new RegExp(
  String.raw`^[^\p{L}\p{N}|]*${WORD}[*_]*[ \t]*(?::[*_]*|$)[ \t]*(.*)$`,
  'iu',
);
/**
 * A citation inside a line, in parentheses (which a link has too) or square brackets:
 * "(Fuente: a.pdf, p. 3)", "[a.pdf, p. 3]". Code comes first, so it is skipped.
 */
const IN_BRACKETS = new RegExp(
  String.raw`(?<code>\x60+)[^\x60\n]+\k<code>` +
    String.raw`|[ \t]*(?<mark>\*\*|__|\*|_)?(?:` +
    String.raw`(?<!\])\([*_]*(?<roundWord>${WORD}[*_]*:)?(?<round>(?:\[[^\]\n]*\]\([^)\n]*\)|\(\d+\)|[^()\n])*)\)` +
    String.raw`|[[【][*_]*(?<squareWord>${WORD}[*_]*:)?(?<square>[^[\]【】\n]*)[\]】](?!\()` +
    String.raw`)\k<mark>`,
  'giu',
);
const LIST_ITEM = /^\s*(?:[-*+•]|\d+[.)])\s+(.*)$/;

const DOCUMENT = 'pdf|docx?|pptx?|odt|odp|epub';
const ANY_FILE = `${DOCUMENT}|xlsx?|ods|txt|md|html?|csv|ipynb`;

/** On its own along a text, a name ends at the first space. */
const PLAIN_NAME = String.raw`[\p{L}\p{N}_][\p{L}\p{N}_.\-]*`;
/** In a citation there is only the name, so it may have spaces: "Unit 2 (1).pdf". */
const SPACED_NAME =
  String.raw`(?<![\p{L}\p{N}_])(?!(?:eta|and|y|e|i)\s)[\p{L}\p{N}_](?:\(\d+\)|[^\n,;:*\x60«»“”"()[\]])*?`;

/** A name that ends in one of `extensions`; between marks it may have spaces. */
const fileName = (extensions: string, plain: string) =>
  String.raw`(?:\*\*|\x60|[«“"])(?<marked>[^*\x60«»“”"\n]+?\.(?:${extensions}))(?:\*\*|\x60|[»”"])` +
  String.raw`|(?<plain>${plain}\.(?:${extensions}))(?![\p{L}\p{N}])`;

const LINK = String.raw`(?<!!)\[(?<title>[^\]]+)\]\((?<url>https?:\/\/[^\s)]+)[^)]*\)`;
const REFERENCE = new RegExp(
  String.raw`${LINK}|(?<address>https?:\/\/[^\s)>\]]*[^\s)>\].,;])|${fileName(ANY_FILE, SPACED_NAME)}`,
  'giu',
);
const MENTION = new RegExp(`${LINK}|${fileName(DOCUMENT, PLAIN_NAME)}`, 'giu');

const IS_DOCUMENT = new RegExp(String.raw`\.(?:${DOCUMENT})$`, 'i');

const MAX_TITLE = 60;
const MAX_DETAIL = 40;

export function placeSources(reply: string): PlacedSources {
  const text = reply.replace(/[\uE000\uE001]/g, '');
  const places: CitedSource[][] = [];
  const place = (sources: CitedSource[]) => placeholder(places.push(unique(sources)) - 1);

  const body = placeCitations(placeClosingList(text, place), place);
  // A reply that is only its sources is shown as it is written.
  if (places.length === 0 || !body.replace(PLACEHOLDER, '').trim())
    return { body: text, places: [], summary: mentioned(text) };

  const all = unique(
    [...places.flat(), ...mentioned(body)].map((source) => ({ ...source, detail: null })),
  );
  const last = places[Number(/\uE000(\d+)\uE001[\s.]*$/.exec(body)?.[1])] ?? [];
  const listed = all.every(({ title }) => last.some((source) => source.title === title));
  return { body, places, summary: listed ? [] : all };
}

type Place = (sources: CitedSource[]) => string;

function placeClosingList(text: string, place: Place): string {
  const lines = text.trimEnd().split('\n');
  const start = closingList(lines);
  if (start === null) return text;
  const [, first = ''] = HEADER.exec(lines[start]!)!;
  const entries = [first, ...lines.slice(start + 1).map((line) => LIST_ITEM.exec(line)?.[1] ?? '')];
  const parsed = entries.filter((entry) => entry.trim()).map(parseEntry);
  // If a part of it cannot be read, it stays in the text: nothing is lost.
  if (parsed.length === 0 || !parsed.every((entry) => entry !== null)) return text;
  return [...lines.slice(0, start), place(parsed.flat())].join('\n');
}

/**
 * The citations along the reply: a line of its own, or a parenthesis such as
 * "(Fuente: a.pdf, p. 3)" after a sentence. Here they must name a file or a link, as
 * anything else may be part of what is being explained.
 */
function placeCitations(text: string, place: Place): string {
  const cite = (entry: string, announced = true): string | null => {
    const sources = entry.search(REFERENCE) >= 0 ? parseEntry(entry) : null;
    if (!sources) return null;
    // Without "Fuente:", a link or a file such as `notes.txt` may be only an example, and
    // several words, a remark.
    const isCitation = ({ title, detail }: CitedSource) =>
      detail || (IS_DOCUMENT.test(title) && !/\s/.test(title));
    if (!announced && !sources.every(isCitation)) return null;
    return place(sources);
  };

  let inCode = false;
  return text
    .split('\n')
    .map((line) => {
      if (/^\s*(?:```|~~~)/.test(line)) inCode = !inCode;
      else if (!inCode) {
        const own = cite(HEADER.exec(line)?.[1] ?? '');
        // Still an item, if it is one of a list.
        if (own) return /^\s*(?:(?:[-*+]|\d+[.)])\s+)?/.exec(line)![0] + own;
        return line.replace(IN_BRACKETS, (whole, ...args) => {
          const { round, roundWord, square, squareWord } = args.at(-1) as Record<string, string>;
          const inside = cite(round ?? square ?? '', Boolean(roundWord ?? squareWord));
          return inside ? ` ${inside}` : whole;
        });
      }
      return line;
    })
    .join('\n');
}

/** The line where the closing list of sources starts; null if the reply has none. */
function closingList(lines: string[]): number | null {
  for (let index = lines.length - 1; index >= 0; index--) {
    const line = lines[index]!;
    if (HEADER.test(line)) return index;
    if (line.trim() && !LIST_ITEM.test(line)) return null;
  }
  return null;
}

/** The sources of one line of the list; null if it says something else too. */
function parseEntry(entry: string): CitedSource[] | null {
  const matches = [...entry.matchAll(REFERENCE)];
  if (matches.length === 0) {
    const title = clean(entry);
    return title && title.length <= MAX_TITLE ? [{ title, url: null, detail: null }] : null;
  }
  if (clean(entry.slice(0, matches[0]!.index))) return null;

  const sources: CitedSource[] = [];
  for (const [index, match] of matches.entries()) {
    const after = entry.slice(match.index + match[0].length, matches[index + 1]?.index);
    const detail = clean(after);
    // Pages, sections…: anything without a number is another remark.
    if (detail && (!/\d/.test(detail) || detail.length > MAX_DETAIL)) return null;
    sources.push({ ...reference(match), detail: detail || null });
  }
  return sources;
}

/**
 * The documents named along a reply without a list of sources. Files such as `notes.txt`
 * and those in code are left out: they are more often an example than a source.
 */
function mentioned(text: string): CitedSource[] {
  const prose = text.replace(/```[\s\S]*?(?:```|$)/g, '').replace(/(`+)[^`\n]+\1/g, '');
  return unique(
    [...prose.matchAll(MENTION)]
      .map((match) => ({ ...reference(match), detail: null }))
      .filter(({ title }) => IS_DOCUMENT.test(title)),
  );
}

function reference({ groups = {} }: RegExpExecArray): { title: string; url: string | null } {
  const { title, url, address, marked, plain } = groups;
  if (url) return { title: title!.replace(/[*`]/g, '').trim(), url };
  if (address) return { title: address.replace(/^https?:\/\/(?:www\.)?/i, ''), url: address };
  return { title: (marked ?? plain)!.trim(), url: null };
}

/** Without marks, the punctuation around it, nor the words that join two sources. */
function clean(text: string): string {
  const edges = /^[\s,;:()[\]·–—-]+|[\s,;:()[\]·–—-]+$/g;
  return text
    .replace(/[*`_]/g, ' ')
    .replace(edges, '')
    .replace(/(?:^|\s)(?:eta|and|y|e|i|&)$/i, '')
    .replace(edges, '')
    .replace(/^\.$/, '');
}

/** Each source once, with the first link and every place in it given for it. */
function unique(sources: CitedSource[]): CitedSource[] {
  const byTitle = new Map<string, CitedSource & { details: Set<string> }>();
  for (const { title, url, detail } of sources) {
    const known = byTitle.get(title) ?? { title, url, detail: null, details: new Set() };
    known.url ??= url;
    if (detail) known.details.add(detail);
    byTitle.set(title, known);
  }
  return [...byTitle.values()].map(({ title, url, details }) => ({
    title,
    url,
    detail: [...details].join(', ') || null,
  }));
}
