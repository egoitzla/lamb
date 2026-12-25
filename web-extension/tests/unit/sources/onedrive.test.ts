import { describe, expect, it } from 'vitest';
import { oneDriveDetector, parseOneDriveUrl } from '@/lib/sources/detectors/onedrive';
import type { LinkTarget } from '@/lib/sources/types';
import { mockMoodleFetch } from '../../helpers/moodle-fetch';

const TOKEN = 'cQabcdef_ghijklmnop-qrstuvwxyz';
const ORG = 'https://upvehueus-my.sharepoint.com';
const CONTENT = 'https://my.microsoftpersonalcontent.com/personal';
const link = (url: string): LinkTarget => ({ type: 'link', url, title: 'Apunteak' });
const SHARED = link(`${ORG}/:t:/g/personal/ane_ehu_eus/${TOKEN}?e=abc`);

describe('parseOneDriveUrl', () => {
  it.each([
    [SHARED.url, `${ORG}/:t:/g/personal/ane_ehu_eus/${TOKEN}?download=1`],
    [
      `https://upvehueus.sharepoint.com/:w:/s/Taldea/${TOKEN}`,
      `https://upvehueus.sharepoint.com/:w:/s/Taldea/${TOKEN}?download=1`,
    ],
    [
      `https://other-my.sharepoint.com/:b:/g/personal/ane_other_edu/${TOKEN}`,
      `https://other-my.sharepoint.com/:b:/g/personal/ane_other_edu/${TOKEN}?download=1`,
    ],
    // The address of the browser, with the link already open.
    [
      `${ORG}/:t:/r/personal/ane_ehu_eus/_layouts/15/onedrive.aspx?id=%2Fa%2Etxt&share=${TOKEN.replace('_', '%5F')}`,
      `${ORG}/:u:/g/personal/ane_ehu_eus/${TOKEN}?download=1`,
    ],
    [
      `${ORG}/personal/ane_ehu_eus/_layouts/15/onedrive.aspx?share=${TOKEN}`,
      `${ORG}/:u:/g/personal/ane_ehu_eus/${TOKEN}?download=1`,
    ],
  ])('downloads %s of an organisation with its cookies', (url, downloadUrl) => {
    expect(parseOneDriveUrl(url)).toEqual({ downloadUrl, credentials: 'include' });
  });

  it.each([
    `https://1drv.ms/b/c/3C18A420/${TOKEN}?e=abc`,
    `https://onedrive.live.com/:b:/g/personal/3C18A420/${TOKEN}?resid=x`,
  ])('downloads %s of a personal account without cookies', (url) => {
    expect(parseOneDriveUrl(url)).toEqual({
      downloadUrl: `${CONTENT}/3c18a420/_layouts/15/download.aspx?share=${TOKEN}`,
      credentials: 'omit',
    });
  });

  it.each([
    `${ORG}/:f:/g/personal/ane_ehu_eus/${TOKEN}`,
    `${ORG}/personal/ane_ehu_eus/_layouts/15/onedrive.aspx?id=%2Fa%2Etxt`,
    `${ORG}/:w:/r/personal/ane_ehu_eus/_layouts/15/Doc.aspx?sourcedoc=x`,
    `https://sharepoint.com/:t:/g/personal/ane/${TOKEN}`,
    `https://x.sharepoint.com.example.org/:t:/g/personal/ane/${TOKEN}`,
    `https://examplesharepoint.com/:t:/g/personal/ane/${TOKEN}`,
    `https://1drv.ms/f/c/3c18a420/${TOKEN}`,
    'https://1drv.ms/b/s!Abc',
    'not a url',
  ])('does not take %s', (url) => {
    expect(parseOneDriveUrl(url)).toBeNull();
  });
});

describe('oneDriveDetector', () => {
  it('reads the name from the address the file is served at, without downloading it', async () => {
    const fetch = mockMoodleFetch(() => ({
      url: `${ORG}/personal/ane_ehu_eus/Documents/1.%20gaia.txt?ga=1`,
      headers: { 'content-type': 'text/plain' },
    }));
    expect(await oneDriveDetector.expectedFile(SHARED)).toEqual({
      filename: '1. gaia.txt',
      extension: 'txt',
    });
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      expect.objectContaining({ method: 'HEAD', credentials: 'include' }),
    );
  });

  it('downloads the file, named as the headers say', async () => {
    mockMoodleFetch(() => ({
      headers: { 'content-disposition': "attachment;filename*=utf-8''1%2E%20gaia%2Epdf" },
      body: '%PDF',
    }));
    expect(await oneDriveDetector.acquire(SHARED)).toMatchObject({
      type: 'file',
      filename: '1. gaia.pdf',
    });
  });

  it.each([
    ['a page', { url: `${ORG}/_layouts/15/AccessDenied.aspx` }],
    ['a page with no name', { headers: { 'content-type': 'text/html; charset=utf-8' } }],
    ['a 403', { status: 403 }],
    ['a 404', { status: 404 }],
  ])('takes %s as a file that is not available', async (_what, answer) => {
    mockMoodleFetch(() => answer);
    await expect(oneDriveDetector.expectedFile(SHARED)).rejects.toMatchObject({
      reason: 'onedrive-not-available',
    });
  });

  it('takes an unreadable redirect (Microsoft’s login page) as not available', async () => {
    mockMoodleFetch((_url, init) => {
      if (init?.redirect === 'follow') throw new TypeError('Failed to fetch');
      return {};
    });
    await expect(oneDriveDetector.expectedFile(SHARED)).rejects.toMatchObject({
      reason: 'onedrive-not-available',
    });
  });

  it('tells when OneDrive cannot be reached, or fails', async () => {
    mockMoodleFetch(() => {
      throw new TypeError('Failed to fetch');
    });
    await expect(oneDriveDetector.acquire(SHARED)).rejects.toMatchObject({
      reason: 'onedrive-network',
    });
    mockMoodleFetch(() => ({ status: 500 }));
    await expect(oneDriveDetector.acquire(SHARED)).rejects.toMatchObject({
      reason: 'onedrive-unexpected-response',
    });
  });
});
