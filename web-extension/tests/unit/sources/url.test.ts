import { describe, expect, it } from 'vitest';
import type { CourseModule } from '@/lib/moodle/course-modules';
import { parseLinkPage, urlResolver } from '@/lib/sources/resolvers/url';
import { linkPageHtml, LOGIN_URL, mockMoodleFetch } from '../../helpers/moodle-fetch';

const MODULE: CourseModule = {
  cmid: 80,
  modname: 'url',
  name: 'Apunteak',
  viewUrl: 'https://moodle.example.org/mod/url/view.php?id=80',
  iconHint: null,
};

describe('parseLinkPage', () => {
  it('reads the link of the activity, not the others in the page', () => {
    expect(parseLinkPage(linkPageHtml('https://example.org/?a=1&b=2'), MODULE.viewUrl)).toBe(
      'https://example.org/?a=1&b=2',
    );
  });

  it('completes links within the Moodle site', () => {
    expect(parseLinkPage(linkPageHtml('/course/view.php?id=5'), MODULE.viewUrl)).toBe(
      'https://moodle.example.org/course/view.php?id=5',
    );
  });

  it.each(['javascript:alert(1)', 'mailto:a@example.org', 'https://'])(
    'does not take %j',
    (href) => {
      expect(parseLinkPage(linkPageHtml(href), MODULE.viewUrl)).toBeNull();
    },
  );
});

describe('urlResolver', () => {
  it('asks Moodle for the page with the link, so it does not redirect', async () => {
    const fetch = mockMoodleFetch(() => ({ body: linkPageHtml('https://example.org/') }));
    expect(await urlResolver.resolve(MODULE)).toEqual({
      type: 'link',
      url: 'https://example.org/',
      title: 'Apunteak',
    });
    expect(fetch).toHaveBeenCalledWith(
      `${MODULE.viewUrl}&forceview=1`,
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('rejects a page without the link, as when it is embedded', async () => {
    mockMoodleFetch(() => ({ body: '<div class="resourcecontent"></div>' }));
    await expect(urlResolver.resolve(MODULE)).rejects.toMatchObject({ reason: 'link-unreadable' });
  });

  it('rejects when the Moodle session is over', async () => {
    mockMoodleFetch(() => ({ url: LOGIN_URL }));
    await expect(urlResolver.resolve(MODULE)).rejects.toMatchObject({ reason: 'login-required' });
  });
});
