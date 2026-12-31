/**
 * Turns the Markdown an assistant writes into HTML that is safe to show.
 */
import DOMPurify from 'dompurify';
import { Marked } from 'marked';
import { PLACEHOLDER, placeSources, type CitedSource } from './sources';

const marked = new Marked({ gfm: true, breaks: true, async: false });

/**
 * What a reply may contain. The rest is dropped, keeping its text. There are no images:
 * loading one would tell its server what the reply says in the address.
 */
const ALLOWED_TAGS = [
  ...['p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote'],
  ...['strong', 'em', 'del', 'code', 'pre', 'a', 'sub', 'sup'],
  ...['ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
];

const FILE_ICON =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>';

/**
 * A reply as HTML, with the sources it cites as labels where it cites them, and all its
 * documents at the end.
 * @param sourcesLabel What the labels are, for screen readers.
 * @param options.openable The caller opens the document of a label, in its `data-title`
 *   and `data-detail`; those without a link are then buttons.
 * @param options.writing It is not finished, so neither are its documents.
 */
export function renderReply(
  text: string,
  sourcesLabel: string,
  { writing = false, openable = false }: { writing?: boolean; openable?: boolean } = {},
): string {
  const { body, places, summary } = placeSources(text);
  const container = toElement(body);

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const node of nodes) {
    // Split by the number of each placeholder: text, number, text…
    const parts = node.data.split(PLACEHOLDER);
    if (parts.length === 1) continue;
    node.replaceWith(
      ...parts.map((part, index) =>
        index % 2 === 0 ? part : sourceLabels(places[Number(part)] ?? [], sourcesLabel, openable),
      ),
    );
  }

  if (!writing && summary.length > 0) {
    const footer = sourceLabels(summary, sourcesLabel, openable);
    footer.classList.add('summary');
    // Seen too, so they are not taken for the sources of the last paragraph alone.
    footer.prepend(textSpan('summary-title', `${sourcesLabel}:`));
    container.append(footer);
  }
  return container.innerHTML;
}

function toElement(text: string): HTMLElement {
  const container = document.createElement('div');
  const fragment = DOMPurify.sanitize(marked.parse(text) as string, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: ['href', 'start'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    RETURN_DOM_FRAGMENT: true,
  });
  if (!fragment) return container;
  for (const link of fragment.querySelectorAll('a')) {
    // A relative address would point inside the extension.
    if (/^(https?:|mailto:)/i.test(link.getAttribute('href') ?? '')) openInTab(link);
    else link.removeAttribute('href');
  }
  container.append(fragment);
  return container;
}

/** Without this, the page would open in the side panel. */
function openInTab(link: HTMLAnchorElement): void {
  link.setAttribute('target', '_blank');
  link.setAttribute('rel', 'noopener noreferrer');
}

/** Built with the DOM, so what the reply says is only ever text. */
function sourceLabels(sources: CitedSource[], label: string, openable: boolean): HTMLElement {
  const group = document.createElement('span');
  group.className = 'sources';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', label);
  for (const { title, url, detail } of sources) {
    const source = document.createElement(url ? 'a' : openable ? 'button' : 'span');
    source.className = 'source';
    source.title = detail ? `${title} · ${detail}` : title;
    if (url) {
      source.setAttribute('href', url);
      openInTab(source as HTMLAnchorElement);
    } else if (openable) {
      source.setAttribute('type', 'button');
    }
    if (openable) {
      source.dataset.title = title;
      if (detail) source.dataset.detail = detail;
    }
    source.innerHTML = FILE_ICON;
    source.append(textSpan('source-title', title));
    if (detail) source.append(' ', textSpan('source-detail', detail));
    group.append(source);
  }
  return group;
}

function textSpan(className: string, text: string): HTMLElement {
  const span = document.createElement('span');
  span.className = className;
  span.textContent = text;
  return span;
}
