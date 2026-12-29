/**
 * Adding a PDF of a Moodle course to a knowledge base, end to end: the simulated
 * Moodle serves a course with a PDF, the side panel adds it to a knowledge base of
 * the test account, and the real LAMB imports it into the library of the course and
 * prepares it (MarkItDown, embeddings and all).
 *
 * The knowledge base is created through LAMB's API for the test. It is deleted after it,
 * as is what the test adds to the libraries of the account.
 */
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { LAMB_URL, MOODLE_URL } from './env';
import { expect, test, type LambSession } from './fixtures';

const COURSE_PATH = '/course/view.php?id=10';
const CMID = 501;
const ACTIVITY = 'Python lists';
const FILE_PATH = '/pluginfile.php/207/mod_resource/content/2/python-lists.pdf';
/** A sentence of the PDF, to find it again in the knowledge base. */
const SENTENCE = 'A Python list keeps its items in order and can be changed after it is created.';

/** A one-page PDF with `lines` of text, enough for MarkItDown to read. */
function textPdf(lines: string[]): Buffer {
  const escape = (text: string) => text.replace(/[\\()]/g, (c) => `\\${c}`);
  const content = `BT /F1 12 Tf 72 720 Td 16 TL ${lines.map((l) => `(${escape(l)}) '`).join(' ')} ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, i) => {
    const offset = pdf.length;
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

/** The captured course page, with a PDF resource and a forum in its main region. */
function coursePage(): string {
  const page = readFileSync(
    fileURLToPath(new URL('../tests/fixtures/moodle/teacher-edit-on.html', import.meta.url)),
    'utf8',
  );
  const activity = (cmid: number, modname: string, name: string) => `
    <li class="activity modtype_${modname}" data-for="cmitem" data-id="${cmid}">
      <div class="activity-item" data-activityname="${name}">
        <a href="${MOODLE_URL}/mod/${modname}/view.php?id=${cmid}">${name}</a>
      </div>
    </li>`;
  return page.replace(
    '<!-- trimmed for the LAMB test fixture -->',
    `<ul data-for="cmlist">${activity(CMID, 'resource', ACTIVITY)}${activity(502, 'forum', 'Announcements')}</ul>`,
  );
}

async function lamb<T>(session: LambSession, path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${LAMB_URL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${session.token}`, ...init.headers },
  });
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
  return (await response.json()) as T;
}

let session: LambSession;
let kbId: string;

type Library = { id: string; name: string; description: string; is_owner: boolean };
const COURSE_URL = `${MOODLE_URL}${COURSE_PATH}`;
/** Those the account had before the test, not to delete one that was in use. */
let librariesBefore: Set<string>;

async function ownLibraries(): Promise<Library[]> {
  const { libraries } = await lamb<{ libraries: Library[] }>(session, '/creator/libraries');
  return libraries.filter((library) => library.is_owner);
}

/**
 * Serves the PDF. Playwright does not intercept the request that follows a redirect,
 * so Moodle's redirect to the file points here instead of to the simulated Moodle.
 * The resolver only reads the `pluginfile.php/…` path of where the redirect ends.
 */
let files: Server;
let fileUrl: string;

test.beforeAll(async () => {
  const pdf = textPdf(['Python lists', SENTENCE, 'Use append to add an item at the end.']);
  files = createServer((request, response) => {
    // The side panel asks with its credentials, from the extension's origin.
    response.setHeader('Access-Control-Allow-Origin', request.headers.origin ?? '*');
    response.setHeader('Access-Control-Allow-Credentials', 'true');
    if (request.url !== FILE_PATH) return void response.writeHead(404).end();
    response.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Length': pdf.length });
    response.end(request.method === 'HEAD' ? undefined : pdf);
  });
  await new Promise<void>((resolve) => files.listen(0, '127.0.0.1', resolve));
  fileUrl = `http://127.0.0.1:${(files.address() as AddressInfo).port}${FILE_PATH}`;
});

test.afterAll(() => new Promise<void>((resolve) => files.close(() => resolve())));

// `moodle` is asked for here so its routes exist before the ones below, which take
// precedence over them for being registered later.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
test.beforeEach(async ({ logIn, context, moodle }) => {
  session = await logIn();
  librariesBefore = new Set((await ownLibraries()).map(({ id }) => id));
  const created = await lamb<{ kb_id: string }>(session, '/creator/knowledgebases', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: `e2e_add_materials_${Date.now()}`, description: 'E2E test' }),
  });
  kbId = created.kb_id;

  await context.route(`${MOODLE_URL}${COURSE_PATH}`, (route) =>
    route.fulfill({ contentType: 'text/html; charset=utf-8', body: coursePage() }),
  );
  await context.route(`${MOODLE_URL}/mod/resource/view.php?id=${CMID}&redirect=1`, (route) =>
    route.fulfill({ status: 303, headers: { Location: fileUrl } }),
  );
});

test.afterEach(async () => {
  if (kbId) await lamb(session, `/creator/knowledgebases/kb/${kbId}`, { method: 'DELETE' });
  for (const { id, description } of librariesBefore ? await ownLibraries() : []) {
    if (!librariesBefore.has(id) && description === COURSE_URL) {
      await lamb(session, `/creator/libraries/${id}`, { method: 'DELETE' });
    }
  }
});

test.setTimeout(150_000);

test('adds a PDF of the Moodle course to a knowledge base, and LAMB prepares it', async ({
  openSidePanel,
  moodle,
}) => {
  const panel: Page = await openSidePanel();
  await panel.goto(`${panel.url()}#/knowledge-bases/${encodeURIComponent(kbId)}`);
  await moodle.open(COURSE_PATH);

  await panel.getByRole('link', { name: 'Add materials' }).click();
  const pdf = panel.getByRole('checkbox', { name: ACTIVITY });
  await expect(pdf).toBeEnabled({ timeout: 15_000 });
  await expect(panel.getByRole('checkbox', { name: 'Announcements' })).toBeDisabled();

  await pdf.check();
  await panel.getByRole('button', { name: 'Add 1 material' }).click();
  await expect(panel.getByText(/LAMB has the materials/)).toBeVisible({ timeout: 30_000 });

  // LAMB imports the file and prepares it.
  type Document = { item_id: string; library_id: string; status: string };
  const documents = async () =>
    (await lamb<{ documents: Document[] }>(session, `/creator/knowledgebases/kb/${kbId}`)).documents;
  await expect
    .poll(async () => (await documents()).map(({ status }) => status), {
      timeout: 120_000,
      intervals: [2_000],
    })
    .toEqual(['ready']);

  // It is in the library of the course, with the page of its activity.
  const [document] = await documents();
  const library = (await ownLibraries()).find(({ id }) => id === document!.library_id);
  expect(library?.description).toBe(COURSE_URL);
  const source = `${MOODLE_URL}/mod/resource/view.php?id=${CMID}`;
  expect(
    await lamb(session, `/creator/libraries/${library!.id}/items/${document!.item_id}`),
  ).toMatchObject({ source_url: source, original_filename: 'python-lists.pdf' });

  // Its text answers questions, and links to the activity.
  const answer = await lamb<unknown>(session, `/creator/knowledgebases/kb/${kbId}/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query_text: 'Can a Python list be changed?', top_k: 3 }),
  });
  expect(JSON.stringify(answer)).toContain('can be changed');
  expect(JSON.stringify(answer)).toContain(source);

  // Back in the knowledge base, the document is listed.
  await panel.getByRole('button', { name: 'Back to the knowledge base' }).click();
  await expect(panel.getByText('python-lists.pdf')).toBeVisible();

  // And its activity is known to be in it.
  await panel.getByRole('link', { name: 'Add materials' }).click();
  await expect(panel.getByText('Already in this knowledge base')).toBeVisible({ timeout: 15_000 });
});

test('waits when LAMB asks to, and then adds the material by itself', async ({
  context,
  openSidePanel,
  moodle,
}) => {
  // Only the first answer is simulated: reaching the real limit takes ten imports, and
  // administrators have none.
  let refused = 0;
  await context.route(`${LAMB_URL}/creator/libraries/*/upload`, async (route) => {
    if (refused > 0 || route.request().method() !== 'POST') return route.fallback();
    refused++;
    await route.fulfill({
      status: 429,
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: { detail: 'Library import limit reached. Retry in 4 seconds.' },
    });
  });

  const panel: Page = await openSidePanel();
  await panel.goto(`${panel.url()}#/knowledge-bases/${encodeURIComponent(kbId)}/add`);
  await moodle.open(COURSE_PATH);
  await panel.getByRole('checkbox', { name: ACTIVITY }).check({ timeout: 15_000 });
  await panel.getByRole('button', { name: 'Add 1 material' }).click();

  await expect(panel.getByText(/Resuming in 0:0\d/)).toBeVisible();
  await expect(panel.getByText(/LAMB has the materials/)).toBeVisible({ timeout: 30_000 });
  expect(refused).toBe(1);
});
