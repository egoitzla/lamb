/**
 * The resolvers and detectors the extension knows. These lists are the only place
 * to register one: the supported module types and `SourceKind` derive from them.
 *
 * - New Moodle module type (e.g. `url`, `folder`): write a `ModuleResolver` and add
 *   it to `RESOLVERS`.
 * - New source (e.g. YouTube, Google Docs): write a `SourceDetector` and add it to
 *   `DETECTORS`, ahead of the more general ones: the first that accepts wins.
 * - New file type stored in Moodle: add its extension to `MOODLE_FILE_EXTENSIONS`.
 */
import type { CourseModule } from '../moodle/course-modules';
import { moodleFileDetector } from './detectors/moodle-file';
import { resourceResolver } from './resolvers/resource';
import type { ModuleResolver, Target } from './types';

export const RESOLVERS: readonly ModuleResolver[] = [resourceResolver];

/** Most specific first. */
export const DETECTORS = [moodleFileDetector] as const;

/** Sources the extension can detect: `moodle-file`… */
export type SourceKind = (typeof DETECTORS)[number]['kind'];

export type Detector = (typeof DETECTORS)[number];

/** Moodle module types with a resolver: the activities LAMB can take content from. */
export const SUPPORTED_MODULES: readonly string[] = RESOLVERS.map((resolver) => resolver.modname);

export function resolverFor(module: CourseModule): ModuleResolver | undefined {
  return RESOLVERS.find((resolver) => resolver.modname === module.modname);
}

export function detectorFor(target: Target): Detector | undefined {
  return DETECTORS.find((detector) => detector.accepts(target));
}

export function detectorOfKind(kind: SourceKind): Detector {
  return DETECTORS.find((detector) => detector.kind === kind)!;
}
