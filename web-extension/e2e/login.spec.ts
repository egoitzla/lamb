/** First use and session handling, against the real LAMB. */
import { expect, getStorage, setStorage, test } from './fixtures';
import { LAMB_EMAIL, LAMB_PASSWORD, LAMB_URL } from './env';

test('a new teacher goes from the welcome screen to home by logging in to LAMB', async ({
  openSidePanel,
  context,
  extensionId,
}) => {
  const panel = await openSidePanel();

  await panel.getByRole('button', { name: 'Get started' }).click();
  await panel.getByRole('button', { name: /I am a teacher/ }).click();
  await expect(panel.getByRole('heading', { name: 'Log in' })).toBeVisible();

  await panel.getByLabel('Server').fill(LAMB_URL);
  await panel.getByLabel('Email').fill(LAMB_EMAIL);
  await panel.getByLabel('Password', { exact: true }).fill(LAMB_PASSWORD);
  await panel.getByRole('button', { name: 'Log in' }).click();

  await expect(panel.getByRole('heading', { name: /^Hello, / })).toBeVisible();
  const session = await getStorage(context, extensionId, 'session');
  expect(session).toMatchObject({
    serverUrl: LAMB_URL,
    token: expect.any(String),
    user: { email: LAMB_EMAIL },
  });
});

test('wrong credentials are rejected by LAMB and shown', async ({
  openSidePanel,
  context,
  extensionId,
}) => {
  await setStorage(context, extensionId, { role: 'teacher' });
  const panel = await openSidePanel();

  await panel.getByLabel('Server').fill(LAMB_URL);
  await panel.getByLabel('Email').fill(LAMB_EMAIL);
  await panel.getByLabel('Password', { exact: true }).fill(`${LAMB_PASSWORD}-wrong`);
  await panel.getByRole('button', { name: 'Log in' }).click();

  await expect(panel.getByRole('alert')).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'Log in' })).toBeVisible();
});

test('the session survives closing the side panel, and logging out ends it', async ({
  openSidePanel,
  logIn,
  context,
  extensionId,
}) => {
  await logIn();

  let panel = await openSidePanel();
  await expect(panel.getByRole('heading', { name: /^Hello, / })).toBeVisible();
  await panel.close();

  panel = await openSidePanel();
  await expect(panel.getByRole('heading', { name: /^Hello, / })).toBeVisible();

  await panel.getByRole('button', { name: /^Account of / }).click();
  await panel.getByRole('button', { name: 'Log out' }).click();
  await expect(panel.getByRole('heading', { name: 'Log in' })).toBeVisible();
  expect(await getStorage(context, extensionId, 'session')).toBeUndefined();
});

test('a token LAMB no longer accepts sends the user to log in again', async ({
  openSidePanel,
  logIn,
  context,
  extensionId,
}) => {
  const session = await logIn();
  await setStorage(context, extensionId, { session: { ...session, token: 'not-a-valid-token' } });

  const panel = await openSidePanel();

  await expect(panel.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await expect(panel.getByRole('status')).toHaveText(/session has expired/);
});
