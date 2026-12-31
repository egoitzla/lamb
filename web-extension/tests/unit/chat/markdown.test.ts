// DOMPurify does not support happy-dom: there it lets everything through.
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderMarkdown } from '@/lib/chat/markdown';

describe('renderMarkdown', () => {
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
