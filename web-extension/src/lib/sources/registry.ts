/**
 * The resolvers and detectors the extension knows. These lists are the only place
 * to register one: the marked module types and `SourceKind` derive from them.
 *
 * - New Moodle module type (e.g. `folder`, `page`): write a `ModuleResolver` and add
 *   it to `RESOLVERS`.
 * - New source (e.g. YouTube): write a `SourceDetector` and add it to
 *   `DETECTORS`, ahead of the more general ones: the first that accepts wins. It also
 *   needs its label in the translations: `resources.kind.<kind>`.
 * - New file type, wherever it is stored: add its extension to `FILE_EXTENSIONS`.
 */
import type { CourseModule } from '../moodle/course-modules';
import { dropboxDetector } from './detectors/dropbox';
import { googleDocsDetector } from './detectors/google-docs';
import { moodleFileDetector } from './detectors/moodle-file';
import { oneDriveDetector } from './detectors/onedrive';
import { resourceResolver } from './resolvers/resource';
import { urlResolver } from './resolvers/url';
import type { ModuleResolver, Target } from './types';

export const RESOLVERS: readonly ModuleResolver[] = [resourceResolver, urlResolver];

/** Most specific first. */
export const DETECTORS = [
  moodleFileDetector,
  googleDocsDetector,
  dropboxDetector,
  oneDriveDetector,
] as const;

/** Sources the extension can detect: `moodle-file`, `google-docs`… */
export type SourceKind = (typeof DETECTORS)[number]['kind'];

export type Detector = (typeof DETECTORS)[number];

/** Moodle module types whose activities get the LAMB icon in the course page. */
export const MARKED_MODULES: readonly string[] = RESOLVERS.filter(
  (resolver) => resolver.markInCourse,
).map((resolver) => resolver.modname);

export function resolverFor(module: CourseModule): ModuleResolver | undefined {
  return RESOLVERS.find((resolver) => resolver.modname === module.modname);
}

export function detectorFor(target: Target): Detector | undefined {
  return DETECTORS.find((detector) => detector.accepts(target));
}

export function detectorOfKind(kind: SourceKind): Detector {
  return DETECTORS.find((detector) => detector.kind === kind)!;
}
