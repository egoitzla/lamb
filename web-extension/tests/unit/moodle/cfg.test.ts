import { describe, expect, it } from 'vitest';
import { readCfgFields, readMoodleCfg, toMoodleCfg } from '@/lib/moodle/cfg';
import {
  DEFAULT_CFG,
  fakeExecuteScript,
  failExecuteScript,
  loadPage,
  SESSKEY,
} from '../../helpers/moodle';

const FIELDS = ['wwwroot', 'courseId', 'siteId'];

describe('readCfgFields (injected into the page)', () => {
  it('reads the requested fields of M.cfg, unescaping JSON slashes', () => {
    loadPage();
    expect(readCfgFields(FIELDS)).toEqual({
      wwwroot: 'https://moodle.example.org',
      courseId: 5,
      siteId: 1,
    });
  });

  it('never returns the sesskey or any field it was not asked for', () => {
    loadPage();
    const result = readCfgFields(FIELDS);
    expect(Object.keys(result ?? {})).toEqual(FIELDS);
    expect(JSON.stringify(result)).not.toContain(SESSKEY);
  });

  it('returns null on a page without M.cfg', () => {
    loadPage({ cfg: null });
    expect(readCfgFields(FIELDS)).toBeNull();
  });

  it('skips braces, quotes and backslashes inside strings', () => {
    loadPage({
      cfg: { ...DEFAULT_CFG, theme: 'we}ird {"theme"} \\ "quoted"', courseId: 9 },
    });
    expect(readCfgFields(FIELDS)).toMatchObject({ courseId: 9 });
  });

  it('handles nested objects', () => {
    loadPage({ cfg: { ...DEFAULT_CFG, homeurl: { a: { b: {} } }, courseId: 8 } });
    expect(readCfgFields(FIELDS)).toMatchObject({ courseId: 8 });
  });

  it('ignores external scripts and finds M.cfg in a later inline script', () => {
    loadPage(`<head>
      <script src="x.js">M.cfg = {"courseId": 1}</script>
      <script>var a = 1;</script>
      <script>M.cfg={"wwwroot":"https://m.test","courseId":3,"siteId":1};</script>
    </head><body></body>`);
    expect(readCfgFields(FIELDS)).toEqual({ wwwroot: 'https://m.test', courseId: 3, siteId: 1 });
  });

  it('returns null for an unterminated or invalid M.cfg', () => {
    loadPage('<head><script>M.cfg = {"wwwroot": "x", </script></head><body></body>');
    expect(readCfgFields(FIELDS)).toBeNull();
    loadPage('<head><script>M.cfg = {wwwroot: undefined};</script></head><body></body>');
    expect(readCfgFields(FIELDS)).toBeNull();
  });
});

describe('toMoodleCfg', () => {
  it('accepts the expected types', () => {
    expect(toMoodleCfg({ wwwroot: 'https://m.test', courseId: 2, siteId: 1 })).toEqual({
      wwwroot: 'https://m.test',
      courseId: 2,
      siteId: 1,
    });
  });

  it.each([
    null,
    undefined,
    'string',
    {},
    { wwwroot: 'https://m.test', courseId: '2', siteId: 1 },
    { wwwroot: 1, courseId: 2, siteId: 1 },
    { wwwroot: 'https://m.test', courseId: 2 },
  ])('rejects %j', (raw) => {
    expect(toMoodleCfg(raw)).toBeNull();
  });
});

describe('readMoodleCfg', () => {
  it('injects the reader into the tab with the allowed fields only', async () => {
    loadPage();
    const executeScript = fakeExecuteScript();
    await expect(readMoodleCfg(12)).resolves.toEqual({
      wwwroot: 'https://moodle.example.org',
      courseId: 5,
      siteId: 1,
    });
    expect(executeScript).toHaveBeenCalledWith(
      expect.objectContaining({ target: { tabId: 12 }, args: [FIELDS] }),
    );
  });

  it('returns null on a page that is not Moodle', async () => {
    loadPage({ cfg: null });
    fakeExecuteScript();
    await expect(readMoodleCfg(12)).resolves.toBeNull();
  });

  it('rejects when the page cannot be inspected', async () => {
    failExecuteScript();
    await expect(readMoodleCfg(12)).rejects.toThrow();
  });
});
