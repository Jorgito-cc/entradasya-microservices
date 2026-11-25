import { defineConfig } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const config = Object.fromEntries(readFileSync('.env', 'utf8').split('\n').filter(line => line.includes('=') && !line.startsWith('#')).map(line => { const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1)]; }));
const cache = join(homedir(), '.cache/ms-playwright');
const installed = existsSync(cache) ? readdirSync(cache).filter(name => name.startsWith('chromium-')).reverse().flatMap(name => [join(cache, name, 'chrome-linux/chrome'), join(cache, name, 'chrome-linux64/chrome')]).find(existsSync) : undefined;
export default defineConfig({
  testDir: './tests', timeout: 45_000, fullyParallel: false, workers: 1, retries: 0,
  reporter: 'list', outputDir: '../.local/browser-results',
  use: {
    baseURL: process.env.TEST_BASE_URL || `http://${config.DEV_HOST}:${config.DEV_PORT}`,
    viewport: { width: 1440, height: 1000 }, locale: 'es-BO', timezoneId: 'America/La_Paz', reducedMotion: 'reduce',
    screenshot: 'only-on-failure', trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || installed },
  },
});
