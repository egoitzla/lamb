/**
 * Resolver of `resource` activities: one file uploaded to Moodle.
 *
 * `mod/resource/view.php?id=<cmid>&redirect=1` makes Moodle redirect straight to
 * the file, whatever display the teacher picked (embed, download, pop-up…):
 * `…/pluginfile.php/<context>/mod_resource/content/<revision>/<path>/<filename>`.
 * A HEAD request is enough to read the name, type, size and revision without
 * downloading the file. Moodle logs it as a view of the activity, as a click would.
 */
import type { CourseModule } from '../../moodle/course-modules';
import { fetchFromMoodle } from '../moodle-http';
import { SourceError, type FileTarget, type ModuleResolver } from '../types';

/** Revision and file name of a `mod_resource` file URL, or null if it is not one. */
export function parseResourceFileUrl(
  rawUrl: string,
): { revision: string; filename: string } | null {
  let pathname: string;
  try {
    pathname = new URL(rawUrl).pathname;
  } catch {
    return null;
  }
  const match = /\/pluginfile\.php\/\d+\/mod_resource\/content\/(\d+)\/(?:.*\/)?([^/]+)$/.exec(
    pathname,
  );
  if (!match) return null;
  try {
    return { revision: match[1]!, filename: decodeURIComponent(match[2]!) };
  } catch {
    return null;
  }
}

/** Extension of a file name, lower case and without the dot. */
export function extensionOf(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot > 0 ? filename.slice(dot + 1).toLowerCase() : '';
}

/** `Content-Type` without its parameters (`; charset=…`), or null. */
export function mimeOf(headers: Headers): string | null {
  return headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() || null;
}

function sizeOf(headers: Headers): number | null {
  const size = Number(headers.get('content-length'));
  return Number.isInteger(size) && size >= 0 && headers.has('content-length') ? size : null;
}

export const resourceResolver = {
  modname: 'resource',
  markInCourse: true,

  async resolve(module: CourseModule): Promise<FileTarget> {
    const url = new URL(module.viewUrl);
    url.searchParams.set('redirect', '1');

    const response = await fetchFromMoodle(url.href, { method: 'HEAD' });
    const file = parseResourceFileUrl(response.url);
    // E.g. a resource without a file, or a Moodle that did not redirect.
    if (!file) throw new SourceError('unexpected-response');

    return {
      type: 'file',
      url: response.url,
      filename: file.filename,
      extension: extensionOf(file.filename),
      mime: mimeOf(response.headers),
      size: sizeOf(response.headers),
      revision: file.revision,
    };
  },
} as const satisfies ModuleResolver;
