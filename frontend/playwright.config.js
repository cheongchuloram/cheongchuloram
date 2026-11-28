import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { loadEnv } from 'vite';

if (existsSync('.env.e2e.local')) loadEnvFile('.env.e2e.local');

// Use the same map key lookup as Vite, including an existing frontend/.env.
const { VITE_KAKAO_MAP_KEY } = loadEnv('e2e', process.cwd());
if (VITE_KAKAO_MAP_KEY) process.env.VITE_KAKAO_MAP_KEY = VITE_KAKAO_MAP_KEY;

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/start-vite.js',
  timeout: 60_000,
  expect: { timeout: 8_000 },
  retries: 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://localhost:15173',
    ...(process.env.E2E_BROWSER_CHANNEL ? { channel: process.env.E2E_BROWSER_CHANNEL } : {}),
  },
  projects: [
    {
      name: 'mock',
      testMatch: '**/*.mock.spec.js',
      use: { trace: 'retain-on-failure', screenshot: 'only-on-failure' },
    },
    {
      name: 'live',
      testMatch: '**/*.live.spec.js',
      // Playwright traces include login payloads, bearer tokens and Kakao SDK URLs.
      use: { trace: 'off', screenshot: 'off' },
    },
  ],
});
