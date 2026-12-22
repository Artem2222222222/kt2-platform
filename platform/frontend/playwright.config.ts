import { defineConfig, devices } from '@playwright/test';

/**
 * E2E-тесты фронтенда (Ф10).
 *
 * Тесты идут против уже запущенного приложения: Vite в Docker (по умолчанию
 * `http://localhost:5174`, он проксирует `/api` в Django на 8001) или против
 * собранного стенда — адрес переопределяется переменной `E2E_BASE_URL`.
 *
 * Сценарии по очереди (`workers: 1`): они работают с одними и теми же данными
 * демо-склада, и параллельный запуск давал бы гонки на статусах документов.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5174',
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
