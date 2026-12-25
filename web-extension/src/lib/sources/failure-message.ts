/** What to tell the user when a source fails. */
import { t } from '../i18n/index.svelte';
import { detectorOfKind, type SourceKind } from './registry';
import type { FailureReason, SourceDetector } from './types';

/**
 * The text for a failure, in the interface language: the one the source declares for
 * it, or else the common one with the name of the source in it.
 * @param kind - Source that failed, or null for Moodle itself (before knowing the source)
 */
export function failureMessage(reason: FailureReason, kind: SourceKind | null): string {
  const detector: SourceDetector | null = kind && detectorOfKind(kind);
  const key = detector?.failureMessages?.[reason] ?? (`source.failed.${reason}` as const);
  return t(key, { source: detector?.name ?? 'Moodle' });
}
