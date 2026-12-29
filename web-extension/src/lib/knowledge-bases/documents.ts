/** What the detail screen shows of the documents of a knowledge base. No runtime state. */
import type { MessageKey } from '../i18n/en';
import type { LambDocumentStatus, LambKnowledgeBaseDetails } from '../types';

/** A row of the document list, from either kind of knowledge base. */
export interface DocumentRow {
  id: string;
  title: string;
  /** When it was added (ms); null if LAMB does not say. */
  addedAt: number | null;
  /** Null in the knowledge bases made before LAMB 1.0: their content no longer changes. */
  status: LambDocumentStatus | null;
  /** Why it cannot be used; null while it can or still may. */
  problem: MessageKey | null;
}

/** The problems LAMB tells apart. Any other is explained as `other`. */
const PROBLEMS = [
  'no_access',
  'import_failed',
  'no_text',
  'not_configured',
  'key_refused',
  'model_missing',
  'model_changed',
  'unavailable',
  'refused',
  'bad_answer',
] as const;

function problemMessage(status: LambDocumentStatus, problem: string | null): MessageKey | null {
  // One that is waiting keeps the problem of its last attempt, but will be tried again.
  if (status !== 'failed' && status !== 'withdrawn') return null;
  const known = PROBLEMS.find((code) => code === problem);
  return `kb.problem.${known ?? 'other'}`;
}

/** LAMB's dates are in UTC but do not say so: without the `Z` they would be read as local. */
function parseUtc(date: string): number | null {
  const time = Date.parse(/(Z|[+-]\d\d:\d\d)$/.test(date) ? date : `${date}Z`);
  return Number.isNaN(time) ? null : time;
}

/** The documents of a knowledge base, newest first. */
export function documentRows({ documents, files }: LambKnowledgeBaseDetails): DocumentRow[] {
  const rows: DocumentRow[] = documents
    ? documents.map((document) => ({
        id: document.item_id,
        title: document.title,
        addedAt: parseUtc(document.added_at),
        status: document.status,
        problem: problemMessage(document.status, document.problem),
      }))
    : (files ?? []).map((file) => ({
        id: String(file.id),
        title: file.filename,
        addedAt: file.created_at ? file.created_at * 1000 : null,
        status: null,
        problem: null,
      }));
  return rows.sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0));
}

/** Whether LAMB is still working on it, so its status will change by itself. */
export function isInProgress({ status }: DocumentRow): boolean {
  return status === 'importing' || status === 'pending' || status === 'processing';
}
