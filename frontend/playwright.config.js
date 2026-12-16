import { defineConfig, devices } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmpDir = path.join(here, 'e2e', '.tmp');
const dbFile = path.join(tmpDir, `e2e-${process.pid}.sqlite3`).replace(/\\/g, '/');
fs.mkdirSync(tmpDir, { recursive: true });

const python = process.env.PYTHON || 'python';
const API_PORT = 5012;
const WEB_PORT = 5183;

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // Fresh SQLite database per run; AI is not called by the E2E flow.
      command: `${python} -m flask --app wsgi db upgrade && ${python} -m flask --app wsgi run --port ${API_PORT}`,
      cwd: path.join(here, '..', 'backend'),
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        DATABASE_URL: `sqlite:///${dbFile}`,
        APP_ENV: 'development',
        FLASK_DEBUG: '0',
        OPENAI_API_KEY: '',
        FRONTEND_URL: `http://localhost:${WEB_PORT}`,
      },
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        VITE_OPEN: 'false',
        VITE_API_TARGET: `http://127.0.0.1:${API_PORT}`,
      },
    },
  ],
});
