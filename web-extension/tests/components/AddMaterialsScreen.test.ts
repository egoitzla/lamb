import { screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import AddMaterialsScreen from '@/lib/components/screens/AddMaterialsScreen.svelte';
import { t } from '@/lib/i18n/index.svelte';
import { KnowledgeBasesState } from '@/lib/knowledge-bases/state.svelte';
import { LEGACY_KB, OWN_PRIVATE_KB, SESSION, SHARED_KB } from '../helpers/fixtures';
import {
  courseSectionHtml,
  fakeExecuteScript,
  moodlePageHtml,
  stubActiveTab,
} from '../helpers/moodle';
import { mockMoodleFetch, PDF_FILE_URL, PDF_HEADERS } from '../helpers/moodle-fetch';
import { currentPath, renderInSession } from '../helpers/session';

const json = (body: unknown, status = 200) => ({
  status,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

const added: Node[] = [];

afterEach(() => {
  for (const node of added.splice(0)) node.parentNode?.removeChild(node);
});

/**
 * The Moodle course page is added to the current body rather than replacing it:
 * Testing Library renders into the body it found first.
 */
function setUp(upload = () => json({ item_id: 'item', already_present: false })) {
  const page = new DOMParser().parseFromString(
    moodlePageHtml({
      content: courseSectionHtml([
        { cmid: 76, modname: 'resource', name: 'Python sarrera', fileIcon: 'pdf' },
        { cmid: 81, modname: 'forum', name: 'Albisteak' },
      ]),
    }),
    'text/html',
  );
  added.push(...page.head.childNodes, ...page.body.childNodes);
  document.head.append(...page.head.childNodes);
  document.body.append(...page.body.childNodes);
  stubActiveTab('https://moodle.example.org/course/view.php?id=5');
  fakeExecuteScript();
  mockMoodleFetch((url, init) => {
    if (url.startsWith(SESSION.serverUrl)) {
      const { pathname } = new URL(url);
      if (pathname.endsWith('/libraries/plugins')) {
        return json({
          plugins: [{ name: 'x', supported_source_types: ['file'], supported_file_types: ['pdf'] }],
        });
      }
      if (pathname.endsWith('/upload')) return upload();
      if (pathname.endsWith('/libraries')) {
        return json(init?.method === 'POST' ? { id: 'lib' } : { libraries: [] });
      }
      return json({ id: 'kb-1', name: 'x', legacy: false, documents: [] });
    }
    return init?.method === 'HEAD'
      ? { url: PDF_FILE_URL, headers: PDF_HEADERS }
      : { headers: { 'content-type': 'application/pdf' }, body: '%PDF' };
  });
}

function render(id = OWN_PRIVATE_KB.id) {
  const list = new KnowledgeBasesState();
  list.items = [OWN_PRIVATE_KB, SHARED_KB, LEGACY_KB];
  list.status = 'ready';
  const user = userEvent.setup();
  renderInSession(AddMaterialsScreen, { knowledgeBases: list, props: { params: { id } } });
  return { user };
}

describe('AddMaterialsScreen', () => {
  it('adds the picked materials and goes back to the knowledge base', async () => {
    setUp();
    const { user } = render();

    const pdf = await screen.findByRole('checkbox', { name: 'Python sarrera' });
    await waitFor(() => expect(pdf).toBeEnabled());
    expect(screen.getByRole('checkbox', { name: 'Albisteak' })).toBeDisabled();
    const submit = screen.getByRole('button', { name: t('add.submit', { count: 0 }) });
    expect(submit).toBeDisabled();

    await user.click(pdf);
    await user.click(screen.getByRole('button', { name: t('add.submitOne') }));

    expect(await screen.findByText(t('add.doneAll'))).toBeInTheDocument();
    expect(screen.getByText(new RegExp(t('add.added')))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: t('add.backToKb') }));
    await waitFor(() => expect(currentPath()).toBe('/knowledge-bases/kb-1'));
  });

  it('only lets the owner add materials', () => {
    setUp();
    render(SHARED_KB.id);
    expect(screen.getByRole('alert')).toHaveTextContent(t('add.ownerOnly'));
    expect(screen.queryByRole('checkbox', { name: 'Python sarrera' })).not.toBeInTheDocument();
  });

  it('adds nothing to a base made before LAMB 1.0', () => {
    setUp();
    render(LEGACY_KB.id);
    expect(screen.getByRole('alert')).toHaveTextContent(t('kb.legacyHelp'));
    expect(screen.queryByText(t('add.intro'))).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Python sarrera' })).not.toBeInTheDocument();
  });

  it('tells how long LAMB asks to wait, and lets the teacher leave it for later', async () => {
    setUp(() => json({ detail: 'Library import limit reached. Retry in 1500 seconds.' }, 429));
    const { user } = render();
    const pdf = await screen.findByRole('checkbox', { name: 'Python sarrera' });
    await waitFor(() => expect(pdf).toBeEnabled());
    await user.click(pdf);
    await user.click(screen.getByRole('button', { name: t('add.submitOne') }));

    expect(await screen.findByText(t('add.resumesIn', { time: '25:00' }))).toBeInTheDocument();
    expect(screen.getByText(/hourly limit/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: t('add.stopWaiting') }));
    expect(screen.getByText(t('add.notSent'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: t('add.retry') })).toBeInTheDocument();
  });
});
