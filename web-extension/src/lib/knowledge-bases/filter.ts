/**
 * Searching, filtering and ordering the knowledge base list. Plain functions, so the
 * list screen only wires them to its controls.
 */
import { ragCollectionIds } from '../api/assistants';
import type { LambAssistant, LambKnowledgeBase } from '../types';

/** Whose knowledge bases the list shows. */
export type OwnerFilter = 'all' | 'mine' | 'shared';

export interface KnowledgeBaseFilters {
  owner: OwnerFilter;
  /** Only those that at least one of the user's assistants answers from. */
  usedOnly: boolean;
  query: string;
}

export const DEFAULT_FILTERS: Readonly<KnowledgeBaseFilters> = {
  owner: 'all',
  usedOnly: false,
  query: '',
};

/** Assistants of the user that answer from each knowledge base, by knowledge base id. */
export type KnowledgeBaseUsage = ReadonlyMap<string, readonly LambAssistant[]>;

export function usageByKnowledgeBase(assistants: readonly LambAssistant[]): KnowledgeBaseUsage {
  const usage = new Map<string, LambAssistant[]>();
  for (const assistant of assistants) {
    for (const id of new Set(ragCollectionIds(assistant))) {
      const users = usage.get(id);
      if (users) users.push(assistant);
      else usage.set(id, [assistant]);
    }
  }
  return usage;
}

/** Machine name made readable: `guia_docente_2526` → `Guia docente 2526`. */
export function humanizeName(name: string): string {
  const words = name.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

type TitledKnowledgeBase = Pick<LambKnowledgeBase, 'name' | 'description' | 'legacy'>;

/**
 * What the list shows as the title: the name the teacher gave it. Those on the old KB
 * server have a machine name instead, so their description goes first.
 */
export function knowledgeBaseTitle(kb: TitledKnowledgeBase): string {
  if (!kb.legacy) return kb.name.trim();
  return kb.description?.trim() || humanizeName(kb.name);
}

/** What goes under the title: whichever of name and description is not in it, or null. */
export function knowledgeBaseSubtitle(kb: TitledKnowledgeBase): string | null {
  const description = kb.description?.trim();
  if (!description) return null;
  return kb.legacy ? kb.name : description;
}

/** Lowercase, without accents, with `_` and `-` as spaces: `Guía_docente` → `guia docente`. */
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** True if every word of the query is in the name, the description or the owner's name. */
export function matchesQuery(kb: LambKnowledgeBase, query: string): boolean {
  const terms = normalizeForSearch(query).split(' ').filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = normalizeForSearch(
    [kb.name, kb.description ?? '', kb.shared_by ?? ''].join(' '),
  );
  return terms.every((term) => haystack.includes(term));
}

/** True when the filters show fewer knowledge bases than the defaults (search aside). */
export function hasActiveFilters(filters: KnowledgeBaseFilters): boolean {
  return filters.owner !== DEFAULT_FILTERS.owner || filters.usedOnly !== DEFAULT_FILTERS.usedOnly;
}

/**
 * The knowledge bases the filters let through, ordered by title.
 * @param usage - Null when the assistants could not be read: `usedOnly` is then ignored.
 */
export function filterKnowledgeBases(
  knowledgeBases: readonly LambKnowledgeBase[],
  filters: KnowledgeBaseFilters,
  usage: KnowledgeBaseUsage | null,
  locale: string,
): LambKnowledgeBase[] {
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
  return knowledgeBases
    .filter(
      (kb) =>
        (filters.owner === 'all' || kb.is_owner === (filters.owner === 'mine')) &&
        (!filters.usedOnly || !usage || (usage.get(kb.id)?.length ?? 0) > 0) &&
        matchesQuery(kb, filters.query),
    )
    .sort((a, b) => collator.compare(knowledgeBaseTitle(a), knowledgeBaseTitle(b)));
}
