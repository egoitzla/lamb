/**
 * Fails fast, with what to do, when something the E2E tests need is missing:
 * the built extension, a running LAMB or a working test account.
 */
import { existsSync } from 'node:fs';
import { EXTENSION_DIR } from './fixtures';
import { LAMB_EMAIL, LAMB_PASSWORD, LAMB_URL } from './env';

export default async function globalSetup() {
  if (!existsSync(`${EXTENSION_DIR}/manifest.json`)) {
    throw new Error(
      `No built extension in ${EXTENSION_DIR}. Run \`npm run test:e2e\`, which builds it.`,
    );
  }

  try {
    await fetch(LAMB_URL, { signal: AbortSignal.timeout(5_000) });
  } catch {
    throw new Error(
      `LAMB does not answer at ${LAMB_URL}. Start it from the repository root with:\n` +
        '  docker compose -f docker-compose.next.yaml up -d lamb openwebui',
    );
  }

  if (!LAMB_EMAIL || !LAMB_PASSWORD) {
    throw new Error('Set LAMB_EMAIL and LAMB_PASSWORD in e2e/.env (copy e2e/.env.sample).');
  }
  const body = new FormData();
  body.append('email', LAMB_EMAIL);
  body.append('password', LAMB_PASSWORD);
  const response = await fetch(`${LAMB_URL}/creator/login`, { method: 'POST', body });
  const payload = (await response.json().catch(() => ({}))) as { success?: boolean };
  if (!response.ok || !payload.success) {
    throw new Error(
      `LAMB rejects the account in e2e/.env (${LAMB_EMAIL}): check LAMB_EMAIL/LAMB_PASSWORD.`,
    );
  }
}
