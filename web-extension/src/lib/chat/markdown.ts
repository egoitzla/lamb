/**
 * Turns the Markdown an assistant writes into HTML that is safe to show.
 */
import DOMPurify from 'dompurify';
import { Marked } from 'marked';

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

export function renderMarkdown(text: string): string {
  const fragment = DOMPurify.sanitize(marked.parse(text) as string, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: ['href', 'start'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    RETURN_DOM_FRAGMENT: true,
  });
  if (!fragment) return '';
  for (const link of fragment.querySelectorAll('a')) {
    // A relative address would point inside the extension.
    if (!/^(https?:|mailto:)/i.test(link.getAttribute('href') ?? '')) {
      link.removeAttribute('href');
      continue;
    }
    // Without it, the page would open in the side panel.
    link.setAttribute('target', '_blank');
    link.setAttribute('rel', 'noopener noreferrer');
  }
  const container = document.createElement('div');
  container.append(fragment);
  return container.innerHTML;
}
