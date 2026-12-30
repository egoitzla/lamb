/** Creating a knowledge base from the side panel, in the real LAMB. Deleted afterwards. */
import { LAMB_URL } from './env';
import { expect, test, type LambSession } from './fixtures';

const name = `E2E · create ${Date.now()}`;
let session: LambSession;

async function lamb(path: string, method = 'GET') {
  const response = await fetch(`${LAMB_URL}/creator/knowledgebases${path}`, {
    method,
    headers: { Authorization: `Bearer ${session.token}` },
  });
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
  return response.json();
}

async function created(): Promise<{ id: string; name: string; description: string }[]> {
  const { knowledge_bases } = await lamb('/user');
  return knowledge_bases.filter((kb: { name: string }) => kb.name === name);
}

test.beforeEach(async ({ logIn }) => {
  session = await logIn();
});

test.afterEach(async () => {
  if (!session) return;
  for (const { id } of await created()) await lamb(`/kb/${id}`, 'DELETE');
});

test('creates a knowledge base and goes on to adding materials', async ({ openSidePanel }) => {
  const panel = await openSidePanel();
  await panel.goto(`${panel.url()}#/knowledge-bases`);
  await panel.getByRole('link', { name: 'New knowledge base' }).click();
  await panel.getByLabel('Name').fill(name);
  await panel.getByLabel('Description (optional)').fill('E2E test');
  await panel.getByRole('button', { name: 'Create knowledge base' }).click();

  await expect(panel.getByRole('heading', { name: 'Add materials' })).toBeVisible();
  await expect(panel.getByText(`To ${name}`)).toBeVisible();
  const kbs = await created();
  expect(kbs).toMatchObject([{ name, description: 'E2E test', is_shared: false }]);
  expect(panel.url()).toContain(`#/knowledge-bases/${kbs[0]!.id}/add`);

  // It is empty, and listed by its name.
  await panel.getByRole('button', { name: 'Back' }).click();
  await expect(panel.getByRole('heading', { name })).toBeVisible();
  await expect(panel.getByText('No documents yet.')).toBeVisible();
  await panel.getByRole('button', { name: 'Back' }).click();
  await expect(panel.getByRole('link', { name: new RegExp(name) })).toBeVisible();
});
