/**
 * The test screen of the source detection, on a course page with a PDF and a forum.
 */
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CourseResourcesScreen from '@/lib/components/screens/CourseResourcesScreen.svelte';
import { t } from '@/lib/i18n/index.svelte';
import {
  courseSectionHtml,
  fakeExecuteScript,
  moodlePageHtml,
  stubActiveTab,
} from '../helpers/moodle';
import { mockMoodleFetch, PDF_FILE_URL, PDF_HEADERS } from '../helpers/moodle-fetch';
import { renderInSession } from '../helpers/session';

const added: Node[] = [];

afterEach(() => {
  for (const node of added.splice(0)) node.parentNode?.removeChild(node);
});

/**
 * Adds a Moodle course page to the document, which stands for the tab. It is added
 * to the current body rather than replacing it (as `loadPage` does): Testing Library
 * renders into the body it found first.
 */
function openCourse() {
  const page = new DOMParser().parseFromString(
    moodlePageHtml({
      content: courseSectionHtml([
        { cmid: 76, modname: 'resource', name: 'Python sarrera', fileIcon: 'pdf' },
        { cmid: 81, modname: 'forum', name: 'Albisteak' },
      ]),
    }),
    'text/html',
  );
  const nodes = [...page.head.childNodes, ...page.body.childNodes];
  added.push(...nodes);
  document.head.append(...page.head.childNodes);
  document.body.append(...page.body.childNodes);
  stubActiveTab('https://moodle.example.org/course/view.php?id=5');
  fakeExecuteScript();
  mockMoodleFetch((_url, init) =>
    init?.method === 'HEAD'
      ? { url: PDF_FILE_URL, headers: PDF_HEADERS }
      : { headers: { 'content-type': 'application/pdf' }, body: '%PDF' },
  );
}

describe('CourseResourcesScreen', () => {
  it('shows what each activity is', async () => {
    openCourse();
    renderInSession(CourseResourcesScreen);

    expect(await screen.findByText('PDF · Moodle file · 246 kB')).toBeInTheDocument();
    expect(screen.getByText(`${t('resources.unsupportedModule')} · forum`)).toBeInTheDocument();
    // Only the detected activity can be downloaded.
    expect(screen.getAllByRole('button', { name: t('resources.tryDownload') })).toHaveLength(1);
  });

  it('downloads the file and offers to save it', async () => {
    openCourse();
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:pdf');
    const user = userEvent.setup();
    renderInSession(CourseResourcesScreen);

    await user.click(await screen.findByRole('button', { name: t('resources.tryDownload') }));

    const save = await screen.findByRole('link', { name: /Save Python sarrera\.pdf/ });
    expect(save).toHaveAttribute('href', 'blob:pdf');
    expect(save).toHaveAttribute('download', 'Python sarrera.pdf');
  });

  it('asks for a course outside of one', async () => {
    stubActiveTab('https://example.org/');
    renderInSession(CourseResourcesScreen);
    expect(await screen.findByText(t('resources.notACourse'))).toBeInTheDocument();
  });
});
