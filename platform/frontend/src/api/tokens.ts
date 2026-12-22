/**
 * Хранилище пары JWT.
 *
 * Токены живут в `localStorage` под одним ключом: при обновлении страницы
 * пользователь остаётся в системе, а межвкладочная синхронизация получается
 * бесплатно. Данные читаются через `useSyncExternalStore` — React сам
 * перерисует интерфейс, когда токен появится или пропадёт.
 *
 * Это не замена серверной защите: access всё равно проверяется на каждом
 * запросе, а истёкший access обновляется middleware клиента (см. `client.ts`).
 */
export interface Tokens {
  access: string;
  refresh: string;
}

export const TOKENS_STORAGE_KEY = 'wms.tokens';

let cached: Tokens | null = null;
let loaded = false;
const listeners = new Set<() => void>();

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    // Приватный режим браузера может запрещать доступ к localStorage.
    return null;
  }
}

function isTokens(value: unknown): value is Tokens {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as { access?: unknown; refresh?: unknown };
  return typeof candidate.access === 'string' && typeof candidate.refresh === 'string';
}

/** Текущая пара токенов или `null`, если пользователь не вошёл. */
export function readTokens(): Tokens | null {
  if (loaded) return cached;

  loaded = true;
  const raw = storage()?.getItem(TOKENS_STORAGE_KEY) ?? null;
  if (raw === null) {
    cached = null;
    return cached;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    cached = isTokens(parsed) ? parsed : null;
  } catch {
    cached = null;
  }
  return cached;
}

function notify() {
  for (const listener of listeners) listener();
}

export function saveTokens(tokens: Tokens): void {
  cached = tokens;
  loaded = true;
  storage()?.setItem(TOKENS_STORAGE_KEY, JSON.stringify(tokens));
  notify();
}

export function clearTokens(): void {
  cached = null;
  loaded = true;
  storage()?.removeItem(TOKENS_STORAGE_KEY);
  notify();
}

export function subscribeTokens(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Снимок для `useSyncExternalStore`: ссылка меняется только при изменении токенов. */
export function getTokensSnapshot(): Tokens | null {
  return readTokens();
}
