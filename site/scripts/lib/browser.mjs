/**
 * Starts the browser for every check script. It tries, in order:
 *
 *   1. Google Chrome (Playwright's "chrome" channel), as installed on GitHub's Ubuntu runners;
 *   2. the Chromium build that this Playwright version expects (npx playwright install chromium);
 *   3. the newest Chromium build in a Playwright browser folder, for when Playwright was updated
 *      but its browser was not downloaded again;
 *   4. Microsoft Edge.
 *
 * It prints which browser started, and lists every attempt when none does.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

/** Where Playwright keeps downloaded browsers on Windows, Linux and macOS. */
function browserFolders() {
  const env = process.env.PLAYWRIGHT_BROWSERS_PATH;
  return [
    env && env !== '0' ? env : '',
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'ms-playwright') : '',
    path.join(os.homedir(), '.cache', 'ms-playwright'),
    path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
  ].filter(Boolean);
}

/** The executable inside a chromium-NNNN folder, by platform and archive layout. */
const EXECUTABLES = [
  ['chrome-win64', 'chrome.exe'],
  ['chrome-win', 'chrome.exe'],
  ['chrome-linux64', 'chrome'],
  ['chrome-linux', 'chrome']
];

/** The executable of the newest installed chromium-NNNN build, or null. */
export function newestChromium() {
  for (const dir of browserFolders()) {
    if (!fs.existsSync(dir)) continue;
    const builds = fs
      .readdirSync(dir)
      .filter((d) => /^chromium-\d+$/.test(d))
      .sort((a, b) => Number(b.slice(9)) - Number(a.slice(9)));
    for (const build of builds) {
      for (const parts of EXECUTABLES) {
        const exe = path.join(dir, build, ...parts);
        if (fs.existsSync(exe)) return exe;
      }
    }
  }
  return null;
}

/**
 * @param {import('playwright').LaunchOptions} [options]
 * @returns {Promise<import('playwright').Browser>}
 */
export async function launchBrowser(options = {}) {
  /** @type {[string, () => Promise<import('playwright').Browser>][]} */
  const attempts = [
    ['Google Chrome', () => chromium.launch({ ...options, channel: 'chrome' })],
    ["Playwright's Chromium", () => chromium.launch(options)],
    [
      'the newest installed Chromium',
      () => {
        const exe = newestChromium();
        if (!exe) throw new Error('no ms-playwright/chromium-* build with a chrome executable');
        return chromium.launch({ ...options, executablePath: exe });
      }
    ],
    ['Microsoft Edge', () => chromium.launch({ ...options, channel: 'msedge' })]
  ];
  const failed = [];
  for (const [name, start] of attempts) {
    try {
      const browser = await start();
      console.log(`Browser: ${name} ${browser.version()}`);
      return browser;
    } catch (e) {
      failed.push(`${name}: ${String(e instanceof Error ? e.message : e).split('\n')[0]}`);
    }
  }
  throw new Error('No browser could start.\n  ' + failed.join('\n  '));
}
