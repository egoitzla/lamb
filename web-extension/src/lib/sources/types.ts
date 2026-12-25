/**
 * Types of the source detection: from an activity of the Moodle course to the
 * content LAMB can take in. It goes in two steps, each with its own registry
 * (see `registry.ts`):
 *
 * 1. A `ModuleResolver` per Moodle module type answers "what is behind this
 *    activity?": a file, or a link to somewhere else.
 * 2. A `SourceDetector` per source answers "what is that, and how do I get its
 *    content?": a Moodle file, a YouTube video, a Google Doc…
 *
 * A YouTube video and a Google Doc are both a `url` module in Moodle, so what a
 * resource is can only be known once its target is resolved.
 */
import type { CourseModule } from '../moodle/course-modules';

/** A file served by Moodle. */
export interface FileTarget {
  type: 'file';
  /** Where the file is downloaded from: `…/pluginfile.php/…/mod_resource/content/3/a.pdf` */
  url: string;
  filename: string;
  /** Lower case, without the dot; empty if the file has none. */
  extension: string;
  /** From the response headers; null if the server sent none. */
  mime: string | null;
  /** Bytes; null if the server did not say. */
  size: number | null;
  /** Moodle's revision of the file: it changes when the teacher replaces it. */
  revision: string | null;
}

/** A page outside Moodle (YouTube, Google Docs, any website). */
export interface LinkTarget {
  type: 'link';
  url: string;
  /** Name of the activity in the course: for content whose own name is not known. */
  title: string;
}

/** What is behind an activity. */
export type Target = FileTarget | LinkTarget;

/** The file a source will hand LAMB, known before fetching it. */
export interface ExpectedFile {
  filename: string;
  /** Lower case, without the dot; empty if the file has none. */
  extension: string;
}

/** Content ready to hand to LAMB. */
export type Acquired =
  | { type: 'file'; blob: Blob; filename: string; mime: string }
  /** LAMB fetches it itself (e.g. a YouTube transcript). */
  | { type: 'url'; url: string };

/** Finds what is behind the activities of one Moodle module type. */
export interface ModuleResolver {
  /** Moodle module type, as in `modtype_<modname>`: `resource`, `url`, `folder`… */
  readonly modname: string;
  /**
   * Whether its activities get the LAMB icon in the course page. They are marked
   * without resolving them, so only for types LAMB can usually take.
   */
  readonly markInCourse: boolean;
  /** Rejects with a {@link SourceError}. */
  resolve(module: CourseModule): Promise<Target>;
}

/** Recognises one source and knows how to get its content. */
export interface SourceDetector {
  readonly kind: string;
  /**
   * Ingestion plugins of the KB server for this source, best first. The first one
   * the server has and that takes the content is used (see `resolvePlugin`).
   */
  readonly preferredPlugins: readonly string[];
  /**
   * Whether any other plugin that takes the file type may be used when none of
   * `preferredPlugins` can. True for sources that hand LAMB a file: any plugin that
   * reads PDF reads this PDF. False for remote sources: those plugins fetch the
   * content themselves and are not interchangeable.
   */
  readonly allowFallback: boolean;
  /** Whether the target is this source. No network: only looks at the target. */
  accepts(target: Target): boolean;
  /**
   * The file `acquire` will return for an accepted target, or null for remote sources
   * (LAMB fetches those itself). It may ask the source for its name, but does not
   * download it. Rejects with a {@link SourceError}, e.g. when it is not public.
   */
  expectedFile(target: Target): Promise<ExpectedFile | null>;
  /** Fetches the content. Only called when it is needed. Rejects with a {@link SourceError}. */
  acquire(target: Target): Promise<Acquired>;
}

/** Why a resource could not be resolved or fetched. */
export type FailureReason =
  /** Moodle sent the user to its login page: their Moodle session is over. */
  | 'moodle-login'
  /** Moodle answered 404 or 403: the activity or its file is gone or hidden. */
  | 'not-found'
  /** Moodle could not be reached. */
  | 'network'
  /** Moodle answered, but not with what was expected (e.g. a page instead of a file). */
  | 'unexpected-response'
  /** The page of a `url` activity does not show its link (e.g. it is embedded). */
  | 'link-unreadable'
  /** Google asks to log in, or the owner does not allow downloads. */
  | 'google-not-public'
  /** The Google document does not exist (any more). */
  | 'google-not-found'
  /** Google could not be reached. */
  | 'google-network'
  /** Google answered, but not with the document. */
  | 'google-unexpected-response'
  /** The Dropbox file is not public or is gone: Dropbox answers the same for both. */
  | 'dropbox-not-available'
  /** Dropbox could not be reached. */
  | 'dropbox-network'
  /** Dropbox answered, but not with the file. */
  | 'dropbox-unexpected-response'
  /** The OneDrive file is not shared with everyone, or is gone. */
  | 'onedrive-not-available'
  /** OneDrive could not be reached. */
  | 'onedrive-network'
  /** OneDrive answered, but not with the file. */
  | 'onedrive-unexpected-response';

export class SourceError extends Error {
  constructor(readonly reason: FailureReason) {
    super(reason);
    this.name = 'SourceError';
  }
}
