/**
 * Chatting with a published assistant from the side panel, in the real LAMB and with the
 * model of its organization. The assistants and chats are deleted afterwards.
 */
import { LAMB_URL } from './env';
import { expect, test, type LambSession } from './fixtures';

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

async function createAssistant(name: string, published: boolean): Promise<number> {
  const defaults = await lamb('/assistant/defaults');
  const { assistant_id } = await lamb('/assistant/create_assistant', 'POST', {
    name,
    description: 'E2E test',
    system_prompt: 'You are a test. Answer in one short sentence.',
    prompt_template: '{user_input}',
    RAG_Top_k: 3,
    RAG_collections: '',
    metadata: JSON.stringify({
      prompt_processor: 'simple_augment',
      connector: defaults.connector,
      llm: defaults.llm,
      rag_processor: 'no_rag',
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
