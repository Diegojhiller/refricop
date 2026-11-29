import { defineConfig, devices } from '@playwright/test';
import os from 'os';
import path from 'path';

// Tests de punta a punta: levanta la API con una base de prueba (refricop_test, se BORRA)
// y el frontend en modo desarrollo. Requiere PostgreSQL levantado.
const API_PORT = 5055;
const WEB_PORT = 4183;
const testDbEnv = {
  NODE_ENV: 'test',
  JWT_SECRET: 'test-secret-solo-para-pruebas-automaticas-0123456789',
  DB_NAME: process.env.TEST_DB_NAME || 'refricop_test',
  DB_HOST: process.env.TEST_DB_HOST || '127.0.0.1',
  DB_PORT: process.env.TEST_DB_PORT || '5432',
  DB_USER: process.env.TEST_DB_USER || 'postgres',
  DB_PASS: process.env.TEST_DB_PASS ?? 'postgres',
  DATABASE_URL: '',
  CLOUDINARY_URL: '',
  // Explícitas para que un backend/.env local no cambie el comportamiento de los tests
  CORS_ORIGINS: `http://127.0.0.1:${WEB_PORT}`,
  TZ: process.env.TZ || 'America/Argentina/Cordoba',
  UPLOAD_DIR: path.join(os.tmpdir(), 'refricop-e2e-uploads'),
  E2E_PORT: String(API_PORT)
};

export default defineConfig({
  testDir: './e2e',
  // Los tests comparten la misma base de datos
  workers: 1,
  fullyParallel: false,
  // Sin reintentos: los tests van en serie sobre la misma base y un reintento la encuentra modificada
  retries: 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    trace: 'retain-on-failure',
    // En Windows se usa el Edge instalado; en CI, el Chromium de Playwright
    ...(process.env.CI ? {} : { channel: 'msedge' })
  },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'], ...(process.env.CI ? {} : { channel: 'msedge' }) }, testIgnore: /mobile\.spec\.js/ },
    { name: 'celular', use: { ...devices['Pixel 7'], ...(process.env.CI ? {} : { channel: 'msedge' }) }, testMatch: /mobile\.spec\.js/ }
  ],
  webServer: [
    {
      command: 'node tests/e2e-server.js',
      cwd: '../backend',
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: testDbEnv,
      reuseExistingServer: false,
      timeout: 60_000
    },
    {
      command: `npx vite --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      url: `http://127.0.0.1:${WEB_PORT}`,
      env: { VITE_API_URL: `http://127.0.0.1:${API_PORT}` },
      reuseExistingServer: !process.env.CI,
      timeout: 60_000
    }
  ]
});
