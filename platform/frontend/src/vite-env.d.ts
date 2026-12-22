/// <reference types="vite/client" />

// Строгая типизация переменных окружения: без `strictImportMetaEnv` Vite
// разрешает любое имя (`Record<string, any>`), и опечатка в имени переменной
// молча даёт `any` вместо ошибки компиляции.
interface ViteTypeOptions {
  strictImportMetaEnv: unknown;
}

interface ImportMetaEnv {
  /** Базовый адрес API. Пусто — запросы идут на тот же origin (Vite или nginx). */
  readonly VITE_API_ORIGIN?: string;
  /** Адрес Django для проксирования `/api` сервером разработки Vite. */
  readonly VITE_API_PROXY_TARGET?: string;
}
