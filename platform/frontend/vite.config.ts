import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/**
 * Адрес Django для проксирования `/api` (И1).
 *
 * В контейнере это `http://web:8000` из `docker-compose.yml`; при запуске
 * Vite на хосте — `http://localhost:8001`. Порт 8000 занят другим проектом,
 * поэтому значение по умолчанию именно 8001.
 */
const apiProxyTarget = process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:8001';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    // Внутри контейнера Vite слушает 5173, наружу проброшен 5174.
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: apiProxyTarget, changeOrigin: true },
      '/media': { target: apiProxyTarget, changeOrigin: true },
      '/healthz': { target: apiProxyTarget, changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    restoreMocks: true,
    unstubGlobals: true,
    reporters: ['default'],
    // В браузере клиент ходит по относительным адресам (`/api/...`), но Node
    // требует абсолютный URL, поэтому тестам задан origin стенда разработки.
    env: {
      VITE_API_ORIGIN: 'http://localhost:8001',
    },
    coverage: {
      provider: 'v8',
      reportsDirectory: './coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/api/schema.d.ts', 'src/main.tsx'],
    },
  },
});
