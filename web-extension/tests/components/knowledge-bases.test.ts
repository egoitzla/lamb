import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import KnowledgeBaseScreen from '@/lib/components/screens/KnowledgeBaseScreen.svelte';
import KnowledgeBasesScreen from '@/lib/components/screens/KnowledgeBasesScreen.svelte';
import { t } from '@/lib/i18n/index.svelte';
import { usageByKnowledgeBase } from '@/lib/knowledge-bases/filter';
import { KnowledgeBasesState } from '@/lib/knowledge-bases/state.svelte';
import type { LambKnowledgeBase } from '@/lib/types';
import { mockFetch, mockFetchRoutes } from '../helpers/fetch';
import { ASSISTANT, OWN_PRIVATE_KB, OWN_SHARED_KB, SESSION, SHARED_KB } from '../helpers/fixtures';
import { currentPath, renderInSession } from '../helpers/session';

/** A list already loaded with the three fixtures, used by {@link ASSISTANT}. */
function loadedList(items: LambKnowledgeBase[] = [OWN_PRIVATE_KB, OWN_SHARED_KB, SHARED_KB]) {
  const list = new KnowledgeBasesState();
  list.items = items;
  list.usage = usageByKnowledgeBase([ASSISTANT]);
  list.status = 'ready';
  return list;
}

function renderList(list = loadedList()) {
  const user = userEvent.setup();
  renderInSession(KnowledgeBasesScreen, { knowledgeBases: list });
  return { list, user };
}

const rows = () => within(screen.getByRole('list', { name: t('kb.title') })).getAllByRole('link');
const status = () => screen.getByRole('status');

describe('KnowledgeBasesScreen', () => {
  it('titles each row with the description, the name under it, ordered by title', () => {
    renderList();
    expect(rows().map((row) => row.querySelector('[title]')?.textContent)).toEqual([
      'Apuntes python',
      OWN_PRIVATE_KB.description,
      SHARED_KB.description,
    ]);
    expect(screen.getByText(OWN_PRIVATE_KB.name)).toBeInTheDocument();
    // Without a description the readable name is the title; the raw name is not repeated.
    expect(screen.queryByText(OWN_SHARED_KB.name)).not.toBeInTheDocument();
    expect(status()).toHaveTextContent(t('kb.count', { count: 3 }));
  });

  it('says who can see own knowledge bases, whose the shared ones are, and who uses them', () => {
    renderList();
    const [notes, guide, rules] = rows();
    expect(notes).toHaveTextContent(t('kb.organization'));
    expect(guide).toHaveTextContent(t('kb.onlyYou'));
    expect(guide).toHaveTextContent(t('kb.usedInOne'));
    expect(rules).toHaveTextContent(t('kb.sharedBy', { name: 'Miren Agirre' }));
    expect(rules).not.toHaveTextContent(t('kb.organization'));
  });

  it('filters by owner and by use, and counts what is shown', async () => {
    const { user } = renderList();
    await user.click(screen.getByRole('button', { name: t('kb.filterShared') }));
    expect(screen.getByRole('button', { name: t('kb.filterShared') })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(rows()).toHaveLength(1);
    expect(status()).toHaveTextContent(t('kb.countFiltered', { shown: 1, total: 3 }));

    await user.click(screen.getByRole('button', { name: t('kb.filterAll') }));
    await user.click(screen.getByRole('checkbox', { name: t('kb.usedOnly') }));
    expect(rows()).toHaveLength(2);
  });

  it('searches without minding accents or underscores, and clears with × or Esc', async () => {
    const { user, list } = renderList();
    const search = screen.getByRole('searchbox', { name: t('kb.search') });

    await user.type(search, 'GUIA docente');
    expect(rows()).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: t('kb.clearSearch') }));
    expect(list.filters.query).toBe('');
    expect(search).toHaveFocus();
    expect(rows()).toHaveLength(3);

    await user.type(search, 'apuntes_python{Escape}');
    expect(search).toHaveValue('');
  });

  it('says what did not match and offers the right way out', async () => {
    const { user } = renderList();
    await user.type(screen.getByRole('searchbox'), 'matemáticas');
    expect(screen.getByText(t('kb.noMatchQuery', { query: 'matemáticas' }))).toBeInTheDocument();
    // The empty state's button and the × in the search box both clear the search.
    expect(screen.getAllByRole('button', { name: t('kb.clearSearch') })).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: t('kb.filterMine') }));
    await user.click(screen.getByRole('button', { name: t('kb.clearSearchAndFilters') }));
    expect(rows()).toHaveLength(3);
    expect(screen.getByRole('button', { name: t('kb.filterAll') })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('offers to clear the filters when they alone hide everything', async () => {
    const { user } = renderList(loadedList([OWN_SHARED_KB]));
    await user.click(screen.getByRole('checkbox', { name: t('kb.usedOnly') }));
    expect(screen.getByText(t('kb.noMatchFilters'))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: t('kb.clearFilters') }));
    expect(rows()).toHaveLength(1);
  });

  it('links each knowledge base by its id', () => {
    renderList();
    expect(rows()[2]).toHaveAttribute('href', `#/knowledge-bases/${SHARED_KB.id}`);
  });

  it('loads the list when it is opened directly', async () => {
    mockFetchRoutes({
      '/creator/knowledgebases/user': { status: 200, body: { knowledge_bases: [OWN_PRIVATE_KB] } },
      '/creator/knowledgebases/shared': { status: 200, body: { knowledge_bases: [] } },
      '/creator/assistant/get_assistants': {
        status: 200,
        body: { assistants: [], total_count: 0 },
      },
    });
    renderList(new KnowledgeBasesState());
    await waitFor(() => expect(rows()).toHaveLength(1));
  });

  it('hides the "used" filter when the assistants could not be read', () => {
    const list = loadedList();
    list.usage = null;
    renderList(list);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByText(t('kb.usedInOne'))).not.toBeInTheDocument();
  });

  it('shows placeholders while loading', () => {
    const list = new KnowledgeBasesState();
    list.status = 'loading';
    renderList(list);
    expect(status()).toHaveTextContent(t('kb.loading'));
  });

  it('explains a failed load and tries again', async () => {
    const list = new KnowledgeBasesState();
    list.status = 'error';
    list.error = t('errors.kbServerOffline');
    const { user } = renderList(list);

    expect(screen.getByRole('alert')).toHaveTextContent(t('errors.kbServerOffline'));
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    mockFetchRoutes({
      '/creator/knowledgebases/user': { status: 200, body: { knowledge_bases: [OWN_PRIVATE_KB] } },
      '/creator/knowledgebases/shared': { status: 200, body: { knowledge_bases: [] } },
      '/creator/assistant/get_assistants': {
        status: 200,
        body: { assistants: [], total_count: 0 },
      },
    });
    await user.click(screen.getByRole('button', { name: t('kb.retry') }));
    await waitFor(() => expect(rows()).toHaveLength(1));
  });

  it('asks for the list again when shown, so changes made in LAMB show up', async () => {
    mockFetchRoutes({
      '/creator/knowledgebases/user': { status: 200, body: { knowledge_bases: [OWN_PRIVATE_KB] } },
      '/creator/knowledgebases/shared': { status: 200, body: { knowledge_bases: [] } },
      '/creator/assistant/get_assistants': { status: 200, body: { assistants: [], total_count: 0 } },
    });
    renderList();
    expect(rows()).toHaveLength(3);
    await waitFor(() => expect(rows()).toHaveLength(1));
  });

  it('points a teacher without knowledge bases to LAMB', () => {
    renderList(loadedList([]));
    expect(screen.getByText(t('kb.firstTitle'))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: t('kb.createInLamb') })).toHaveAttribute(
      'href',
      `${SESSION.serverUrl}/knowledgebases`,
    );
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('goes back', async () => {
    const { user } = renderList();
    await user.click(screen.getByRole('button', { name: t('header.back') }));
    await waitFor(() => expect(currentPath()).toBe('/'));
  });
});

describe('KnowledgeBaseScreen', () => {
  const DETAILS = {
    id: 'kb-1',
    name: OWN_PRIVATE_KB.name,
    files: [
      { id: 1, filename: 'tema1.pdf', created_at: 1_700_000_000 },
      { id: 2, filename: 'tema2.pdf', created_at: 1_760_000_000 },
    ],
  };

  function renderDetail(
    assistants: (typeof ASSISTANT)[] | null = [ASSISTANT],
    list = loadedList(),
    id = OWN_PRIVATE_KB.id,
  ) {
    list.usage = assistants === null ? null : new Map([[OWN_PRIVATE_KB.id, assistants]]);
    const user = userEvent.setup();
    renderInSession(KnowledgeBaseScreen, { knowledgeBases: list, props: { params: { id } } });
    return { user };
  }

  it('shows the documents, newest first, and how the ingestion goes', async () => {
    mockFetchRoutes({
      '/creator/knowledgebases/kb/kb-1': { status: 200, body: DETAILS },
      '/creator/knowledgebases/kb/kb-1/ingestion-status': {
        status: 200,
        body: { total_jobs: 4, by_status: { completed: 2, processing: 1, failed: 1 } },
      },
    });
    renderDetail();

    expect(
      screen.getByRole('heading', { level: 1, name: OWN_PRIVATE_KB.description! }),
    ).toBeInTheDocument();
    await screen.findByText('tema1.pdf');
    const documents = screen.getAllByText(/tema\d\.pdf/).map((node) => node.textContent);
    expect(documents).toEqual(['tema2.pdf', 'tema1.pdf']);
    expect(screen.getByText(t('kb.documentCount', { count: 2 }))).toBeInTheDocument();
    expect(screen.getByText(t('kb.processing', { count: 1 }))).toBeInTheDocument();
    expect(screen.getByText(t('kb.failed', { count: 1 }))).toBeInTheDocument();
  });

  it('lists the assistants that use it, without their user prefix', () => {
    mockFetch(200, DETAILS);
    renderDetail();
    expect(screen.getByText('Tutor_Python')).toBeInTheDocument();
  });

  it.each([
    [[], 'kb.notUsed'],
    [null, 'kb.usageUnknown'],
  ] as const)('with assistants %j says %s', (assistants, key) => {
    mockFetch(200, DETAILS);
    renderDetail(assistants === null ? null : [...assistants]);
    expect(screen.getByText(t(key))).toBeInTheDocument();
  });

  it('links to adding materials, and to LAMB', () => {
    mockFetch(200, DETAILS);
    renderDetail();
    expect(screen.getByRole('link', { name: t('kb.addMaterials') })).toHaveAttribute(
      'href',
      '#/knowledge-bases/kb-1/add',
    );
    expect(screen.getByRole('link', { name: t('kb.openInLamb') })).toHaveAttribute(
      'href',
      `${SESSION.serverUrl}/knowledgebases?view=detail&id=kb-1`,
    );
  });

  it('only lets the owner add materials', () => {
    mockFetch(200, DETAILS);
    renderDetail([ASSISTANT], loadedList(), SHARED_KB.id);
    expect(screen.queryByRole('link', { name: t('kb.addMaterials') })).not.toBeInTheDocument();
    expect(screen.getByText(t('add.ownerOnly'))).toBeInTheDocument();
  });

  it('says when it has no documents', async () => {
    mockFetch(200, { ...DETAILS, files: [] });
    renderDetail();
    expect(await screen.findByText(t('kb.noDocuments'))).toBeInTheDocument();
  });

  it('explains a failed load and tries again', async () => {
    mockFetch(200, { kb_server_available: false });
    const { user } = renderDetail();
    expect(await screen.findByRole('alert')).toHaveTextContent(t('errors.kbServerOffline'));

    mockFetch(200, DETAILS);
    await user.click(screen.getByRole('button', { name: t('kb.retry') }));
    expect(await screen.findByText('tema1.pdf')).toBeInTheDocument();
  });

  it('goes back', async () => {
    mockFetch(200, DETAILS);
    const { user } = renderDetail();
    await user.click(screen.getByRole('button', { name: t('header.back') }));
    await waitFor(() => expect(currentPath()).toBe('/knowledge-bases'));
  });

  it('says when the id is not one of the knowledge bases', () => {
    renderDetail([ASSISTANT], loadedList(), 'kb-missing');
    expect(screen.getByRole('alert')).toHaveTextContent(t('kb.notFound'));
  });

  it('loads the list first when it is opened directly', async () => {
    mockFetchRoutes({
      '/creator/knowledgebases/user': { status: 200, body: { knowledge_bases: [OWN_PRIVATE_KB] } },
      '/creator/knowledgebases/shared': { status: 200, body: { knowledge_bases: [] } },
      '/creator/assistant/get_assistants': {
        status: 200,
        body: { assistants: [ASSISTANT], total_count: 1 },
      },
      '/creator/knowledgebases/kb/kb-1': { status: 200, body: DETAILS },
    });
    renderInSession(KnowledgeBaseScreen, { props: { params: { id: OWN_PRIVATE_KB.id } } });
    expect(screen.getByRole('status')).toHaveTextContent(t('app.loading'));
    expect(await screen.findByText('tema1.pdf')).toBeInTheDocument();
    expect(screen.getByText('Tutor_Python')).toBeInTheDocument();
  });
});
