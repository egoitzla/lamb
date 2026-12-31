// DOMPurify does not support happy-dom: there it lets everything through.
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderReply } from '@/lib/chat/markdown';

const renderMarkdown = (text: string) => renderReply(text, 'Sources');

describe('the Markdown of a reply', () => {
  it('renders what replies use', () => {
    const html = renderMarkdown('Use **for**:\n\n- one\n- `two`\n\n```python\nif a < b:\n```');
    expect(html).toContain('<strong>for</strong>');
    expect(html).toContain('<li>one</li>');
    expect(html).toContain('<code>two</code>');
    expect(html).toContain('<pre><code>if a &lt; b:');
  });

  it('opens links in another tab', () => {
    const html = renderMarkdown('[Tema 2](https://moodle.example.org/mod/resource/view.php?id=7)');
    expect(html).toContain('href="https://moodle.example.org/mod/resource/view.php?id=7"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it.each(['[a](/docs/1)', '[a](#/login)', '[a](javascript:alert(1))', '[a](data:text/html,x)'])(
    'leaves %s as text',
    (markdown) => {
      const html = renderMarkdown(markdown);
      expect(html).toContain('a');
      expect(html).not.toContain('href');
    },
  );

  it.each([
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '![x](https://evil.example/?q=secret)',
    '<iframe src="https://evil.example"></iframe>',
    '<p style="position:fixed" onclick="alert(1)">x</p>',
    '<form action="https://evil.example"><input name="password"></form>',
    '<svg><a xlink:href="javascript:alert(1)">x</a></svg>',
  ])('drops what is not text: %s', (markdown) => {
    expect(renderMarkdown(`Hi\n\n${markdown}`)).not.toMatch(
      /<(script|img|iframe|form|input|svg)|on\w+=|style=|evil\.example\/?\?|javascript:/i,
    );
  });
});

describe('the sources of a reply', () => {
  const render = (text: string, writing = false) => {
    const element = document.createElement('div');
    element.innerHTML = renderReply(text, 'Sources', { writing });
    return element;
  };

  it('puts each source where it is cited', () => {
    const reply = render('One.  \n(Source: a.pdf, pp. 1–4)\n\nTwo.  \n(Source: a.pdf, pp. 30–32)');
    const paragraphs = [...reply.querySelectorAll('p')].map((one) => one.textContent);
    expect(paragraphs).toEqual(['One.a.pdf pp. 1–4', 'Two.a.pdf pp. 30–32']);
    expect(reply.querySelectorAll('[role=group][aria-label=Sources]')).toHaveLength(2);
  });

  it('links those with an address, in another tab', () => {
    const link = render('One.\n\nSource: [Unit 2](https://m.example.org/2)').querySelector('a')!;
    expect(link.className).toBe('source');
    expect(link.getAttribute('href')).toBe('https://m.example.org/2');
    expect(link.target).toBe('_blank');
  });

  it('shows names as text, never as HTML', () => {
    const reply = render('One.\n\nSource: "<img src=x onerror=alert(1)>.pdf"');
    expect(reply.querySelector('img')).toBeNull();
    expect(reply.textContent).toContain('<img src=x onerror=alert(1)>.pdf');
  });

  it('adds what it only names at the end, once it is finished', () => {
    const text = 'It is in **a.pdf**, in a part.';
    expect(render(text).lastElementChild?.textContent).toBe('Sources:a.pdf');
    expect(render(text, true).querySelector('.sources')).toBeNull();
  });
});
