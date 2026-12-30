import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FILTERS,
  filterKnowledgeBases,
  hasActiveFilters,
  humanizeName,
  knowledgeBaseSubtitle,
  knowledgeBaseTitle,
  matchesQuery,
  normalizeForSearch,
  usageByKnowledgeBase,
} from '@/lib/knowledge-bases/filter';
import {
  ASSISTANT,
  LEGACY_KB,
  OWN_PRIVATE_KB,
  OWN_SHARED_KB,
  SHARED_KB,
} from '../../helpers/fixtures';

const ALL = [SHARED_KB, OWN_PRIVATE_KB, OWN_SHARED_KB];
const titles = (kbs: { name: string; description?: string | null }[]) =>
  kbs.map(knowledgeBaseTitle);

describe('humanizeName', () => {
  it.each([
    ['guia_docente_2526', 'Guia docente 2526'],
    ['estilo-pep8', 'Estilo pep8'],
    ['__a__b__', 'A b'],
    ['', ''],
  ])('%j → %j', (name, expected) => {
    expect(humanizeName(name)).toBe(expected);
  });
});

describe('knowledgeBaseTitle and knowledgeBaseSubtitle', () => {
  it('are the name, as written, and the description', () => {
    const kb = { name: 'Tema_1 · listas', description: ' Apuntes. ' };
    expect(knowledgeBaseTitle(kb)).toBe('Tema_1 · listas');
    expect(knowledgeBaseSubtitle(kb)).toBe('Apuntes.');
  });

  it('swap places on the old KB server', () => {
    expect(knowledgeBaseTitle(LEGACY_KB)).toBe(LEGACY_KB.description);
    expect(knowledgeBaseSubtitle(LEGACY_KB)).toBe(LEGACY_KB.name);
  });

  it.each([[''], ['   '], [null], [undefined]])('are only the name with description %j', (d) => {
    const kb = { name: 'apuntes_python', description: d };
    expect(knowledgeBaseTitle(kb)).toBe('apuntes_python');
    expect(knowledgeBaseTitle({ ...kb, legacy: true })).toBe('Apuntes python');
    expect(knowledgeBaseSubtitle(kb)).toBeNull();
    expect(knowledgeBaseSubtitle({ ...kb, legacy: true })).toBeNull();
  });
});

describe('normalizeForSearch', () => {
  it('drops accents and case, and reads _ and - as spaces', () => {
    expect(normalizeForSearch('  Guía_DOCENTE-2526  ')).toBe('guia docente 2526');
  });
});

describe('matchesQuery', () => {
  it.each([
    ['', true],
    ['   ', true],
    ['guia docente', true],
    ['GUÍA', true],
    ['docente guia', true],
    ['guia_docente', true],
    ['evaluación', true],
    ['matematicas', false],
    ['guia matematicas', false],
  ])('query %j matches the teaching guide: %j', (query, expected) => {
    expect(matchesQuery(OWN_PRIVATE_KB, query)).toBe(expected);
  });

  it('finds a shared knowledge base by its owner', () => {
    expect(matchesQuery(SHARED_KB, 'miren')).toBe(true);
  });
});

describe('usageByKnowledgeBase', () => {
  it('lists, for each knowledge base, the assistants that use it once each', () => {
    const other = { ...ASSISTANT, id: 12, RAG_collections: 'kb-3,kb-3,' };
    const usage = usageByKnowledgeBase([
      ASSISTANT,
      other,
      { ...ASSISTANT, id: 13, RAG_collections: null },
    ]);
    expect(usage.get('kb-1')?.map((a) => a.id)).toEqual([11]);
    expect(usage.get('kb-3')?.map((a) => a.id)).toEqual([11, 12]);
    expect(usage.has('kb-2')).toBe(false);
  });
});

describe('hasActiveFilters', () => {
  it('ignores the search', () => {
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, query: 'x' })).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, owner: 'mine' })).toBe(true);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, usedOnly: true })).toBe(true);
  });
});

describe('filterKnowledgeBases', () => {
  const usage = usageByKnowledgeBase([ASSISTANT]);

  it('orders by title', () => {
    expect(titles(filterKnowledgeBases(ALL, DEFAULT_FILTERS, usage, 'es'))).toEqual([
      OWN_SHARED_KB.name,
      OWN_PRIVATE_KB.name,
      SHARED_KB.name,
    ]);
  });

  it.each([
    ['mine', [OWN_SHARED_KB, OWN_PRIVATE_KB]],
    ['shared', [SHARED_KB]],
  ] as const)('keeps the %s ones', (owner, expected) => {
    expect(filterKnowledgeBases(ALL, { ...DEFAULT_FILTERS, owner }, usage, 'es')).toEqual(expected);
  });

  it('keeps those used by the assistants', () => {
    const used = filterKnowledgeBases(ALL, { ...DEFAULT_FILTERS, usedOnly: true }, usage, 'es');
    expect(used).toEqual([OWN_PRIVATE_KB, SHARED_KB]);
  });

  it('ignores "used only" when the usage is unknown', () => {
    const all = filterKnowledgeBases(ALL, { ...DEFAULT_FILTERS, usedOnly: true }, null, 'es');
    expect(all).toHaveLength(3);
  });

  it('combines the filters with the search', () => {
    const filters = { owner: 'mine', usedOnly: false, query: 'python' } as const;
    expect(filterKnowledgeBases(ALL, filters, usage, 'es')).toEqual([OWN_SHARED_KB]);
  });
});
