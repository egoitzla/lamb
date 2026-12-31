import { describe, expect, it } from 'vitest';
import { placeSources } from '@/lib/chat/sources';

/** Shows the placeholders as `{0}`, to read them here. */
function place(text: string) {
  const { body, ...rest } = placeSources(text);
  return { body: body.replace(/\uE000(\d+)\uE001/g, '{$1}'), ...rest };
}

const source = (title: string, url: string | null = null, detail: string | null = null) => ({
  title,
  url,
  detail,
});
const MOODLE = 'https://moodle.example.org/mod/resource/view.php?id=7';

describe('a closing list of sources', () => {
  it.each([
    [`Fuente: [Tema 2](${MOODLE})`, [source('Tema 2', MOODLE)]],
    ['Iturria: 1_Python_2526.pdf, 1–4 or.', [source('1_Python_2526.pdf', null, '1–4 or.')]],
    ['**Iturriak:** a.pdf (1. or.) eta b.pdf', [source('a.pdf', null, '1. or.'), source('b.pdf')]],
    ['*Source: "Unit 2 loops.pdf"*', [source('Unit 2 loops.pdf')]],
    ['Fuentes:\n- a.txt\n- Tema 3', [source('a.txt'), source('Tema 3')]],
    [`### Fonts\n\n1. [a](${MOODLE})\n2. b.docx, p. 3`, [source('a', MOODLE), source('b.docx', null, 'p. 3')]],
    ['Fuente: https://www.python.org/doc.', [source('python.org/doc', 'https://www.python.org/doc')]],
    ['Fuentes: a.pdf, a.pdf', [source('a.pdf')]],
  ])('is taken out of the text: %s', (list, sources) => {
    expect(place(`Una respuesta.\n\n${list}\n`)).toEqual({
      body: 'Una respuesta.\n\n{0}',
      places: [sources],
      summary: [],
    });
  });

  it.each([
    'Hola.\n\nFuente: el libro de la asignatura, sobre todo sus primeros capítulos y los anexos.',
    'Hola.\n\nFuente: a.pdf y también lo que contamos en clase',
    'Fuente: Tema 2',
    'Hola.\n\nFuentes:',
  ])('stays when it is not only sources: %s', (text) => {
    expect(place(text).body).toBe(text);
  });
});

describe('citations along the text', () => {
  it('stay where they are, each with its pages', () => {
    const text =
      'Python hemen dago.  \n(Iturria: 1_Python_2526.pdf, pp. 1–4)\n\n' +
      'Lengoaia **sinplea** da.  \n(Iturria: 1_Python_2526.pdf, pp. 30–32)\n';
    const { body, places } = place(text);
    // Numbered in the order they are found: the closing one first.
    expect(body).toBe('Python hemen dago.  \n{1}\n\nLengoaia **sinplea** da.  \n{0}');
    expect(places).toEqual([
      [source('1_Python_2526.pdf', null, 'pp. 30–32')],
      [source('1_Python_2526.pdf', null, 'pp. 1–4')],
    ]);
  });

  it('can be inside a line, in parentheses or brackets, or an item of a list', () => {
    const text = `Uno (Fuente: [Tema 2](${MOODLE}), p. 3). Dos [Source: b.pdf].\n- Fuente: c.pdf\n\nFin.`;
    expect(place(text)).toEqual({
      body: 'Uno {0}. Dos {1}.\n- {2}\n\nFin.',
      places: [[source('Tema 2', MOODLE, 'p. 3')], [source('b.pdf')], [source('c.pdf')]],
      summary: [source('Tema 2', MOODLE), source('b.pdf'), source('c.pdf')],
    });
  });

  it('need no "Fuente:" when they are a document in brackets', () => {
    const text =
      '**Python** lengoaia da. [1_Python_2526.pdf, pp. 1–4]\n\n' +
      '- **Nola:** `print ("Kaixo, hi!")`. [1_Python_2526.pdf, pp. 4–7]\n' +
      '- **Zer:** sinplea (b.docx) **[c.pdf, 2. or.]** 【d.pdf】\n\nLaburbilduz, egokia da.';
    expect(place(text)).toEqual({
      body:
        '**Python** lengoaia da. {0}\n\n- **Nola:** `print ("Kaixo, hi!")`. {1}\n' +
        '- **Zer:** sinplea {2} {3} {4}\n\nLaburbilduz, egokia da.',
      places: [
        [source('1_Python_2526.pdf', null, 'pp. 1–4')],
        [source('1_Python_2526.pdf', null, 'pp. 4–7')],
        [source('b.docx')],
        [source('c.pdf', null, '2. or.')],
        [source('d.pdf')],
      ],
      summary: ['1_Python_2526.pdf', 'b.docx', 'c.pdf', 'd.pdf'].map((title) => source(title)),
    });
  });

  it('can name files with spaces', () => {
    const text = 'Uno [1_Python 2526.pdf, pp. 1–4]. Dos (Fuente: Tema 2 (1).pdf y Tema 3.pdf). Fin.';
    expect(place(text).places).toEqual([
      [source('1_Python 2526.pdf', null, 'pp. 1–4')],
      [source('Tema 2 (1).pdf'), source('Tema 3.pdf')],
    ]);
  });

  it.each([
    'Está en el libro (mira el archivo libro.txt).',
    'Uno (fuente: elaboración propia). Dos.',
    'Fuente: 12 V\n\nDos.',
    '```\n(Fuente: a.pdf)\n```\n\nDos.',
    '| Fuente: a.txt |\n|---|\n| b |',
    'Usa `open("a.pdf")` o `f(a.pdf)`.',
    'Crea un archivo (notas.txt) y mira [1, 2] y (p. 3).',
    'Visita su web ([python.org](https://www.python.org)).',
    '[Apuntes](https://m.example.org/a.pdf)',
  ])('leaves what is not a citation: %s', (text) => {
    expect(place(text)).toEqual({ body: text, places: [], summary: [] });
  });
});

describe('without a closing list', () => {
  it('finds the documents named along the text, and leaves it as it is', () => {
    const text = `**1_Python.pdf** fitxategia da, eta [b.docx](${MOODLE}).\n\n- 1_Python.pdf`;
    expect(place(text)).toEqual({
      body: text,
      places: [],
      summary: [source('1_Python.pdf'), source('b.docx', MOODLE)],
    });
  });

  it.each([
    'Abre notas.txt con `open("datos.pdf")`.',
    '```python\nopen("datos.pdf")\n```',
    'Más en [python.org](https://www.python.org).',
    'La fuente de Tcl: otra cosa.\n\nFin.',
  ])('does not take an example or any link for a source: %s', (text) => {
    expect(place(text)).toEqual({ body: text, places: [], summary: [] });
  });
});
