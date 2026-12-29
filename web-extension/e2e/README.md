# End-to-end tests

The built extension in a real Chromium (Playwright), using Chromium's real extension
APIs (`tabs`, `scripting`, `storage`, the background service worker), against:

- **a real LAMB**, started with Docker: login, `/creator/me` and expired sessions are
  checked against the current backend;
- **a simulated Moodle**: every request to `https://moodle.ikasten.io` (the extension's
  host permission) is answered with the pages captured in `tests/fixtures/moodle`, so
  the extension injects its scripts as it would on the real site, but the tests need no
  network, no Moodle account and always see the same pages. Moodle's CSS, JS and
  anything not captured get a 404; the real site is never contacted.

## Running them

1. Start LAMB. To install one, follow the
   [native installation guide](../../Documentation/installation/native-09.md). The old KB
   server is not needed. `add-materials.spec.ts` also needs a provider of embeddings in the
   organization of the account, and uses it for one short PDF per test.

2. Once, in `web-extension/`:

   ```bash
   npx playwright install chromium   # the browser Playwright drives
   cp e2e/.env.sample e2e/.env       # then set a LAMB creator account in it
   ```

3. Run them; this builds the extension first:

   ```bash
   npm run test:e2e
   npm run test:e2e:headed           # the same, with the browser visible and slowed down
   ```

To watch them, `test:e2e:headed` shows the browser and waits 400 ms between actions
(`SLOW_MO=1000 npm run test:e2e:headed` for slower). To pick tests and step through them:

```bash
npx wxt build && npx playwright test -c e2e/playwright.config.ts --ui
```

If LAMB is not running or the account is wrong, the run stops at once and says so.
Failures leave traces and screenshots in `test-results/e2e/`; open a trace with
`npx playwright show-trace <path>/trace.zip`.

## How they work

`fixtures.ts` gives each test:

| Fixture           | What it is                                                                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `context`         | A Chromium with a fresh profile and the extension from `.output/chrome-mv3` loaded                                                                                           |
| `extensionId`     | The extension's id, from its service worker URL                                                                                                                              |
| `openSidePanel()` | Opens `chrome-extension://<id>/sidepanel.html` in a tab. Playwright cannot open the browser's side panel, but the page and its code are the same                             |
| `moodle`          | The simulated Moodle: `moodle.open(path)` opens a page in a new tab in front, `moodle.serve(path, fixture)` changes what a path returns (e.g. after edit mode is turned off) |
| `logIn()`         | Logs in to LAMB through its API and stores the session as the extension does, for the tests that are not about logging in                                                    |

The side panel tab stays in the background while Moodle is in front, so for the
extension Moodle is the active tab, as with the real side panel.

| Spec                    | Covers                                                                                                                                                                                                |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `login.spec.ts`         | First use (welcome → role → login → home), wrong credentials, the session surviving the panel being closed, logout, and a token LAMB no longer accepts                                                |
| `teacher-check.spec.ts` | Teacher detected with edit mode on; the pill following the page as edit mode is turned off and the role is switched; re-checking when the user switches tab; section pages; pages that are not Moodle |
| `add-materials.spec.ts` | A PDF of the course going into the library of the course and from there to the knowledge base, answering a question and shown as already added; waiting by itself at LAMB's limit of imports          |

## Limits

- **Chromium only.** Playwright cannot load extensions in Firefox; check Firefox by hand
  (`npm run dev:firefox`).
- **Captured pages.** They are as Moodle served them on the day they were captured.
  Recapture them when Moodle is upgraded (see `tests/fixtures/moodle/README.md`).
- **Not in CI yet.** They need LAMB running; the unit and component tests
  (`npm test`) need nothing.
