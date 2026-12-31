/**
 * Chatting with a published assistant from the side panel, in the real LAMB and with the
 * model of its organization. The assistants and chats are deleted afterwards.
 */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { BrowserContext, Page } from '@playwright/test';
import { LAMB_URL } from './env';
import { expect, test, type LambSession } from './fixtures';
import { textPdf } from './pdf';

const stamp = Date.now();
let session: LambSession;
const assistantIds: number[] = [];

async function lamb(path: string, method = 'GET', body?: unknown) {
  const response = await fetch(`${LAMB_URL}/creator${path}`, {
    method,
    headers: { Authorization: `Bearer ${session.token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
  return response.json();
}

async function createAssistant(
  name: string,
  published: boolean,
  collections = '',
): Promise<number> {
  const defaults = await lamb('/assistant/defaults');
  const { assistant_id } = await lamb('/assistant/create_assistant', 'POST', {
    name,
    description: 'E2E test',
    system_prompt: 'You are a test. Answer in one short sentence.',
    prompt_template: '{context} {user_input}',
    RAG_Top_k: 3,
    RAG_collections: collections,
    metadata: JSON.stringify({
      prompt_processor: 'simple_augment',
      connector: defaults.connector,
      llm: defaults.llm,
      rag_processor: collections ? 'context_aware_rag' : 'no_rag',
    }),
  });
  assistantIds.push(assistant_id);
  if (published) await lamb(`/assistant/publish/${assistant_id}`, 'PUT', { publish_status: true });
  return assistant_id;
}

test.beforeEach(async ({ logIn }) => {
  session = await logIn();
});

test.afterEach(async () => {
  for (const id of assistantIds.splice(0)) {
    const { chats } = await lamb(`/chats?assistant_id=${id}`);
    for (const chat of chats) await lamb(`/chats/${chat.id}`, 'DELETE');
    await lamb(`/assistant/delete_assistant/${id}`, 'DELETE');
  }
});

test('chats with a published assistant, in one conversation of LAMB', async ({ openSidePanel }) => {
  test.setTimeout(120_000);
  const id = await createAssistant(`e2e_chat_${stamp}`, true);
  await createAssistant(`e2e_draft_${stamp}`, false);

  const panel = await openSidePanel();
  await panel.getByRole('link', { name: /^Chat/ }).click();
  await panel.getByRole('button', { name: /^Change assistant/ }).click();
  await panel.getByRole('textbox', { name: 'Search assistants' }).fill(String(stamp));
  const options = panel.getByRole('listitem');
  await expect(options).toHaveCount(1);
  await options.getByRole('button', { name: `e2e chat ${stamp}` }).click();

  const box = panel.getByRole('textbox', { name: 'Write a message' });
  for (const [index, question] of ['Say hello.', 'What did I ask you before?'].entries()) {
    await box.fill(question);
    await box.press('Enter');
    await expect(panel.getByRole('button', { name: 'Copy reply' })).toHaveCount(index + 1, {
      timeout: 45_000,
    });
    await expect(panel.getByRole('button', { name: 'Send' })).toBeVisible({ timeout: 45_000 });
  }

  const { chats } = await lamb(`/chats?assistant_id=${id}`);
  expect(chats).toHaveLength(1);
  const { title, messages } = await lamb(`/chats/${chats[0].id}`);
  expect(title).toBe('Say hello.');
  expect(messages.map(({ role }: { role: string }) => role)).toEqual([
    'user',
    'assistant',
    'user',
    'assistant',
  ]);
});

const pdf = textPdf(['Python lists', 'A Python list keeps its items in order.']);

/** An assistant that cites a PDF, `sourceUrl` being the page LAMB is told it comes from. */
async function openCitedPdf(
  { openSidePanel, context }: { openSidePanel: () => Promise<Page>; context: BrowserContext },
  sourceUrl: string | null,
  check: (tab: Page, panel: Page) => Promise<void>,
): Promise<void> {
  // LAMB keeps the name of a published assistant taken, even once it is deleted.
  const name = `e2e_sources_${Date.now()}`;
  const { id: libraryId } = await lamb('/libraries', 'POST', {
    name: name,
    description: 'E2E test',
  });
  let kbId: string | undefined;
  try {
    const body = new FormData();
    body.append('file', new Blob([new Uint8Array(pdf)], { type: 'application/pdf' }), '1_Python 2526.pdf');
    if (sourceUrl) body.append('source_url', sourceUrl);
    const uploaded = await fetch(`${LAMB_URL}/creator/libraries/${libraryId}/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.token}` },
      body,
    });
    const { item_id } = await uploaded.json();
    const created = await lamb('/knowledgebases', 'POST', {
      name: name,
      description: 'E2E test',
    });
    kbId = created.kb_id as string;
    await lamb(`/knowledgebases/kb/${kbId}/documents`, 'POST', {
      library_id: libraryId,
      item_ids: [item_id],
    });
    await expect
      .poll(async () => (await lamb(`/libraries/${libraryId}/items/${item_id}`)).status, {
        timeout: 40_000,
      })
      .toBe('ready');
    await createAssistant(name, true, kbId);

    // What the model writes changes each time: here it is fixed. The rest is the real LAMB.
    await context.route('**/chat/completions', (route) =>
      route.fulfill({
        headers: { 'Access-Control-Allow-Origin': '*' },
        json: { choices: [{ message: { content: 'It is so. [1_Python 2526.pdf, pp. 1–4]' } }] },
      }),
    );
    const panel = await openSidePanel();
    await panel.goto(`${panel.url()}#/chat`);
    await panel.getByRole('button', { name: /^Change assistant/ }).click();
    await panel.getByRole('textbox', { name: 'Search assistants' }).fill(name.replaceAll('_', ' ').slice(4));
    await panel.getByRole('listitem').getByRole('button').click();
    await panel.getByRole('textbox', { name: 'Write a message' }).fill('Why?');
    await panel.getByRole('button', { name: 'Send' }).click();

    const [tab] = await Promise.all([
      context.waitForEvent('page'),
      panel.getByRole('button', { name: '1_Python 2526.pdf pp. 1–4' }).click(),
    ]);
    await check(tab, panel);
    await expect(panel.getByRole('alert')).toHaveCount(0);
  } finally {
    if (kbId) await lamb(`/knowledgebases/kb/${kbId}`, 'DELETE');
    await lamb(`/libraries/${libraryId}`, 'DELETE');
  }
}

test('opens a cited PDF in Moodle, at its page', async ({ openSidePanel, context }) => {
  test.setTimeout(60_000);
  // As Moodle: the activity shows the file in a page of its own unless `redirect` is asked for.
  const moodle = createServer((request, response) => {
    const url = new URL(request.url!, 'http://localhost');
    if (url.pathname === '/pluginfile.php/7/python.pdf') {
      response.writeHead(200, { 'Content-Type': 'application/pdf' }).end(pdf);
    } else if (url.searchParams.get('id') === '7' && url.searchParams.get('redirect') === '1') {
      response.writeHead(303, { Location: '/pluginfile.php/7/python.pdf' }).end();
    } else {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => moodle.listen(0, '127.0.0.1', resolve));
  const site = `http://127.0.0.1:${(moodle.address() as AddressInfo).port}`;
  try {
    await openCitedPdf({ openSidePanel, context }, `${site}/mod/resource/view.php?id=7`, (tab) =>
      expect.poll(() => tab.url()).toBe(`${site}/pluginfile.php/7/python.pdf#page=1`),
    );
  } finally {
    moodle.closeAllConnections();
    await new Promise((resolve) => moodle.close(resolve));
  }
});

test('opens the copy of LAMB when the PDF does not come from Moodle', async ({
  openSidePanel,
  context,
}) => {
  test.setTimeout(60_000);
  await openCitedPdf({ openSidePanel, context }, null, async (tab, panel) => {
    await expect.poll(() => tab.url()).toMatch(/^blob:chrome-extension:.*#page=1$/);
    // The very file that was uploaded, taken as a PDF.
    const file = await panel.evaluate(async (url) => {
      const blob = await (await fetch(url)).blob();
      return { type: blob.type, size: blob.size };
    }, tab.url().split('#')[0]!);
    expect(file).toEqual({ type: 'application/pdf', size: pdf.length });
  });
});
