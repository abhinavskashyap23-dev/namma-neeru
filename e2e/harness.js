import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = 5055;
export const BASE = `http://localhost:${PORT}`;
export const PASSWORD = 'e2e-password-1';

/** Starts the real server on a fresh in-memory database filled with the demo data. */
export async function startApp() {
  const server = spawn(process.execPath, ['server/src/index.js'], {
    cwd: ROOT,
    env: { ...process.env, API_PORT: PORT, SEED_PASSWORD: PASSWORD, MONGODB_URI: '' },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) throw new Error('The server stopped while starting');
    try {
      if ((await fetch(`${BASE}/api/health`)).ok) return server;
    } catch {
      // not listening yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  server.kill();
  throw new Error('The server did not start in 60 seconds');
}

/** Uses an installed browser, so nothing extra has to be downloaded. */
export async function launchBrowser() {
  for (const channel of ['chrome', 'msedge']) {
    try {
      return await chromium.launch({ channel });
    } catch {
      // try the next one
    }
  }
  throw new Error('Install Google Chrome or Microsoft Edge to run the browser tests');
}

export async function signIn(page, email) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('button', { name: 'Sign out' }).waitFor();
}
