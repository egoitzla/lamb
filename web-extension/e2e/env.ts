/** Settings of the E2E run, from e2e/.env (see .env.sample). */

/** LAMB server the extension logs in to. */
export const LAMB_URL = (process.env.LAMB_URL ?? 'http://localhost:9099').replace(/\/+$/, '');

/** A LAMB creator account; never a real person's. */
export const LAMB_EMAIL = process.env.LAMB_EMAIL ?? '';
export const LAMB_PASSWORD = process.env.LAMB_PASSWORD ?? '';

/** The Moodle the extension may inspect (its host permission); requests to it are simulated. */
export const MOODLE_URL = 'https://moodle.ikasten.io';

/** Show the browser while the tests run: `HEADED=1 npm run test:e2e`. */
export const HEADED = !!process.env.HEADED;

/** Pause between browser actions, in ms, to follow them: `SLOW_MO=500`. */
export const SLOW_MO = Number(process.env.SLOW_MO ?? 0);
