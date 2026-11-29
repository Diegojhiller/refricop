import { defineConfig } from 'vitest/config';
import os from 'os';
import path from 'path';

// Los tests usan una base PostgreSQL propia (por defecto "refricop_test") que se BORRA y recrea.
// Se puede cambiar con TEST_DB_NAME, TEST_DB_HOST, TEST_DB_USER, TEST_DB_PASS y TEST_DB_PORT.
export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: './tests/globalSetup.js',
    // Todos los archivos comparten la misma base: se corren de a uno
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-secret-solo-para-pruebas-automaticas-0123456789',
      DB_NAME: process.env.TEST_DB_NAME || 'refricop_test',
      DB_HOST: process.env.TEST_DB_HOST || '127.0.0.1',
      DB_PORT: process.env.TEST_DB_PORT || '5432',
      DB_USER: process.env.TEST_DB_USER || 'postgres',
      DB_PASS: process.env.TEST_DB_PASS ?? 'postgres',
      DATABASE_URL: '',
      CLOUDINARY_URL: '',
      CORS_ORIGINS: '',
      UPLOAD_DIR: path.join(os.tmpdir(), 'refricop-test-uploads')
    }
  }
});
