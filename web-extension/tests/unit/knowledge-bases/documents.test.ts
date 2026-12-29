import { describe, expect, it } from 'vitest';
import { documentRows, isInProgress } from '@/lib/knowledge-bases/documents';
import type { LambDocumentStatus, LambKnowledgeBaseDocument } from '@/lib/types';

const KB = { id: 'kb', name: 'x' };

function document(changes: Partial<LambKnowledgeBaseDocument> = {}): LambKnowledgeBaseDocument {
  return {
    item_id: 'a',
    library_id: 'lib',
    title: 'a.pdf',
    status: 'ready',
    problem: null,
    added_at: '2026-12-29T20:21:32.740677',
    ...changes,
  };
}

const row = (changes: Partial<LambKnowledgeBaseDocument>) =>
  documentRows({ ...KB, documents: [document(changes)] })[0]!;

describe('documentRows', () => {
  it('lists the documents newest first, reading their dates as UTC', () => {
    const rows = documentRows({
      ...KB,
      documents: [document(), document({ item_id: 'b', added_at: '2026-12-30T08:00:00' })],
    });
    expect(rows.map(({ id }) => id)).toEqual(['b', 'a']);
    expect(rows[0]?.addedAt).toBe(Date.UTC(2026, 11, 30, 8));
  });

  it('keeps a time zone the date does have, and does without a date it cannot read', () => {
    expect(row({ added_at: '2026-12-30T08:00:00+01:00' }).addedAt).toBe(Date.UTC(2026, 11, 30, 7));
    expect(row({ added_at: '' }).addedAt).toBeNull();
  });

  it.each([
    ['failed', 'no_text', 'kb.problem.no_text'],
    ['withdrawn', 'no_access', 'kb.problem.no_access'],
    ['failed', 'something_new', 'kb.problem.other'],
    ['failed', null, 'kb.problem.other'],
    // It will be tried again.
    ['pending', 'unavailable', null],
    ['ready', 'unavailable', null],
  ] as const)('explains %s with %s as %s', (status, problem, message) => {
    expect(row({ status, problem }).problem).toBe(message);
  });

  it('lists the files of an old knowledge base without a status', () => {
    const files = [{ id: 1, filename: 'a.pdf', created_at: 1_700_000_000 }];
    expect(documentRows({ ...KB, legacy: true, files })).toEqual([
      { id: '1', title: 'a.pdf', addedAt: 1_700_000_000_000, status: null, problem: null },
    ]);
  });

  it('is empty without either', () => {
    expect(documentRows(KB)).toEqual([]);
  });
});

it.each<[LambDocumentStatus, boolean]>([
  ['importing', true],
  ['pending', true],
  ['processing', true],
  ['ready', false],
  ['failed', false],
  ['withdrawn', false],
])('isInProgress: %s → %s', (status, expected) => {
  expect(isInProgress(row({ status }))).toBe(expected);
});
