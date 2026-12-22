/**
 * Where a file added to a knowledge base comes from. The KB server stores it with
 * every chunk (`citation` and `moodle_provenance` in the chunk metadata), so answers
 * can link back to the Moodle activity and a later update can find which file of
 * the knowledge base belongs to which activity.
 */
import type { CourseModule } from '../moodle/course-modules';
import type { SourceKind } from '../sources/registry';
import type { Target } from '../sources/types';

export interface MoodleProvenance {
  /**
   * Stable identity of the activity: `<site>|<course id>|cm:<cmid>`. It does not
   * change when the teacher replaces the file, so an update matches on it.
   */
  key: string;
  /** Detector that got the content: `moodle-file`, `google-docs`… */
  kind: SourceKind;
  /** Moodle root URL, as in `M.cfg.wwwroot`. */
  site: string;
  course_id: number;
  module_id: number;
  /** Name of the activity in the course. */
  title: string;
  /** The activity's page: what answers cite. */
  source_url: string;
  filename: string;
  /** Where the activity links to, for content outside Moodle; null for its own files. */
  external_url: string | null;
  /** Moodle's revision of the file when it was added; null if unknown or outside Moodle. */
  revision: string | null;
  /** ISO 8601 time when the file was sent to LAMB. */
  imported_at: string;
}

/** The stable key of an activity: `<site>|<course id>|cm:<cmid>`. */
export function provenanceKey(site: string, courseId: number, cmid: number): string {
  return `${site.replace(/\/+$/, '')}|${courseId}|cm:${cmid}`;
}

/**
 * Citation and provenance of the content of an activity, to send with it. The activity
 * is cited, also when the content is outside Moodle: it is where students find it.
 */
export function activitySource(
  course: { siteUrl: string; courseId: number },
  module: CourseModule,
  content: { kind: SourceKind; target: Target; filename: string },
  now: Date = new Date(),
): { citation: string; provenance: MoodleProvenance } {
  const { kind, target, filename } = content;
  const site = course.siteUrl.replace(/\/+$/, '');
  return {
    citation: module.viewUrl,
    provenance: {
      key: provenanceKey(site, course.courseId, module.cmid),
      kind,
      site,
      course_id: course.courseId,
      module_id: module.cmid,
      title: module.name,
      source_url: module.viewUrl,
      filename,
      external_url: target.type === 'link' ? target.url : null,
      revision: target.type === 'file' ? target.revision : null,
      imported_at: now.toISOString(),
    },
  };
}
