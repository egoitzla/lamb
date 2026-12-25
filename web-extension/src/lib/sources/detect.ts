/**
 * Detection of the activities of a course: resolve each one with the resolver of
 * its module type, then find the detector of its target.
 */
import type { CourseModule } from '../moodle/course-modules';
import { FILE_EXTENSIONS } from './files';
import { detectorFor, detectorOfKind, resolverFor, type SourceKind } from './registry';
import { SourceError, type Acquired, type ExpectedFile, type FailureReason, type Target } from './types';

export type Detection =
  | {
      status: 'detected';
      kind: SourceKind;
      target: Target;
      /** The file it will be handed to LAMB as; null for remote sources. */
      file: ExpectedFile | null;
    }
  | {
      status: 'unsupported';
      /**
       * `module-type`: no resolver for the module type.
       * `target`: no detector for what is behind it, or a file type LAMB cannot take.
       */
      reason: 'module-type' | 'target';
      /** What is behind the activity, when it could be resolved. */
      target?: Target;
      /** The file, when its type is the reason. */
      file?: ExpectedFile;
    }
  | {
      status: 'failed';
      reason: FailureReason;
      /** Source that failed; null if Moodle did, before knowing the source. */
      kind: SourceKind | null;
    };

function failure(error: unknown, kind: SourceKind | null): Detection {
  // Anything else is a bug in a resolver; it must not stop the other activities.
  if (!(error instanceof SourceError)) console.warn('[LAMB] Detection failed:', error);
  return {
    status: 'failed',
    reason: error instanceof SourceError ? error.reason : 'unexpected-response',
    kind,
  };
}

/** What an activity is. Never rejects: failures are part of the answer. */
export async function detectModule(module: CourseModule): Promise<Detection> {
  const resolver = resolverFor(module);
  if (!resolver) return { status: 'unsupported', reason: 'module-type' };

  let target: Target;
  try {
    target = await resolver.resolve(module);
  } catch (error) {
    return failure(error, null);
  }

  const detector = detectorFor(target);
  if (!detector) return { status: 'unsupported', reason: 'target', target };
  try {
    const file = await detector.expectedFile(target);
    // Some links do not tell the type of file until the source is asked.
    if (file && !FILE_EXTENSIONS.includes(file.extension)) {
      return { status: 'unsupported', reason: 'target', target, file };
    }
    return { status: 'detected', kind: detector.kind, target, file };
  } catch (error) {
    return failure(error, detector.kind);
  }
}

/** Fetches the content of a detected activity. Rejects with a {@link SourceError}. */
export async function acquire(detection: { kind: SourceKind; target: Target }): Promise<Acquired> {
  try {
    return await detectorOfKind(detection.kind).acquire(detection.target);
  } catch (error) {
    if (error instanceof SourceError) throw error;
    console.warn('[LAMB] Download failed:', error);
    throw new SourceError('unexpected-response');
  }
}
