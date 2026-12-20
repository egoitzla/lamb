import { describe, expect, it } from 'vitest';
import { moodleFileSource, provenanceKey } from '@/lib/ingestion/provenance';
import type { CourseModule } from '@/lib/moodle/course-modules';
import type { FileTarget } from '@/lib/sources/types';

const MODULE: CourseModule = {
  cmid: 76,
  modname: 'resource',
  name: 'Python sarrera',
  viewUrl: 'https://moodle.example.org/mod/resource/view.php?id=76',
  iconHint: 'pdf',
};

const TARGET: FileTarget = {
  type: 'file',
  url: 'https://moodle.example.org/pluginfile.php/9/mod_resource/content/3/Python%20sarrera.pdf',
  filename: 'Python sarrera.pdf',
  extension: 'pdf',
  mime: 'application/pdf',
  size: 1024,
  revision: '3',
};

describe('provenanceKey', () => {
  it('identifies the activity by site, course and cmid, whatever the trailing slash', () => {
    expect(provenanceKey('https://moodle.example.org/', 5, 76)).toBe(
      'https://moodle.example.org|5|cm:76',
    );
    expect(provenanceKey('https://example.org/moodle', 5, 76)).toBe(
      'https://example.org/moodle|5|cm:76',
    );
  });
});

describe('moodleFileSource', () => {
  it('cites the activity page and records where the file comes from', () => {
    const now = new Date('2026-12-20T10:00:00Z');
    const course = { siteUrl: 'https://moodle.example.org/', courseId: 5 };
    expect(moodleFileSource(course, MODULE, TARGET, now)).toEqual({
      citation: MODULE.viewUrl,
      provenance: {
        key: 'https://moodle.example.org|5|cm:76',
        kind: 'moodle-file',
        site: 'https://moodle.example.org',
        course_id: 5,
        module_id: 76,
        title: 'Python sarrera',
        source_url: MODULE.viewUrl,
        filename: 'Python sarrera.pdf',
        revision: '3',
        imported_at: '2026-12-20T10:00:00.000Z',
      },
    });
  });

  it('does not cite the file itself: its URL holds the revision and needs a Moodle session', () => {
    const { citation } = moodleFileSource(
      { siteUrl: 'https://moodle.example.org', courseId: 5 },
      MODULE,
      TARGET,
    );
    expect(citation).not.toContain('pluginfile.php');
  });
});
