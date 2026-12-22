/**
 * Типизированный клиент API (Ф2).
 *
 * Схема — единственный источник правды: `openapi-fetch` получает тип `paths`
 * из сгенерированного `schema.d.ts`, поэтому адреса, параметры запроса и тела
 * ответов проверяет компилятор. Переименование поля в API без перегенерации
 * типов валит `npm run build`.
 *
 * Авторизация: `Authorization: Bearer <access>` подставляет middleware.
 * Если access истёк, он обновляется по refresh-токену до запроса, а на 401
 * запрос повторяется один раз — так «истёкший access» не выкидывает
 * пользователя из интерфейса.
 */
import createClient, { type Middleware } from 'openapi-fetch';

import { ApiError, parseErrorBody } from './errors';
import type { paths } from './schema';
import { clearTokens, readTokens, saveTokens } from './tokens';

/**
 * Префикс адреса API. В браузере схема сама начинается с `/api/`, поэтому
 * базой служит адрес страницы: запросы уходят на тот же origin, где Vite
 * (в разработке) или nginx (на стенде) проксируют их в Django.
 *
 * В тестах и при раздельных доменах origin задаётся `VITE_API_ORIGIN`.
 */
export const API_ORIGIN: string = import.meta.env.VITE_API_ORIGIN ?? '';

export const REFRESH_ENDPOINT = '/api/auth/token/refresh/';
export const TOKEN_ENDPOINT = '/api/auth/token/';

export interface Credentials {
  username: string;
  password: string;
}

/** Считает `exp` из JWT. Нужен, чтобы обновить access заранее, а не по 401. */
export function tokenExpiresAt(token: string): number | null {
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
    const decoded: unknown = JSON.parse(globalThis.atob(padded));
    if (typeof decoded === 'object' && decoded !== null && 'exp' in decoded) {
      const exp = (decoded as { exp: unknown }).exp;
      return typeof exp === 'number' ? exp * 1000 : null;
    }
    return null;
  } catch {
    return null;
  }
}

/** Сколько секунд до истечения access остаётся «запасом» перед обновлением. */
const REFRESH_MARGIN_MS = 30_000;

export function isAccessTokenFresh(token: string, now: number = Date.now()): boolean {
  const expiresAt = tokenExpiresAt(token);
  // Токен без читаемого `exp` считаем рабочим: сервер решит по факту 401.
  if (expiresAt === null) return true;
  return expiresAt - REFRESH_MARGIN_MS > now;
}

let refreshInFlight: Promise<string | null> | null = null;

/** Обновляет access по refresh-токену. Параллельные вызовы ждут один запрос. */
export function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  const tokens = readTokens();
  if (!tokens?.refresh) return Promise.resolve(null);

  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${API_ORIGIN}${REFRESH_ENDPOINT}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refresh: tokens.refresh }),
      });
      if (!response.ok) {
        clearTokens();
        return null;
      }
      const data: unknown = await response.json();
      const access =
        typeof data === 'object' && data !== null && 'access' in data
          ? (data as { access: unknown }).access
          : undefined;
      if (typeof access !== 'string') {
        clearTokens();
        return null;
      }
      saveTokens({ access, refresh: tokens.refresh });
      return access;
    } catch {
      // Сеть недоступна: токены не трогаем, пользователь увидит ошибку запроса.
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

const authMiddleware: Middleware = {
  async onRequest({ request }) {
    let tokens = readTokens();
    if (tokens && !isAccessTokenFresh(tokens.access)) {
      const access = await refreshAccessToken();
      if (access === null) {
        clearTokens();
        return request;
      }
      tokens = { access, refresh: tokens.refresh };
    }
    if (tokens) request.headers.set('Authorization', `Bearer ${tokens.access}`);
    return request;
  },

  async onResponse({ request, response }) {
    // Повторяем только безопасные запросы: у POST тело уже прочитано, и
    // отправлять его второй раз из middleware нельзя.
    if (response.status !== 401 || request.method !== 'GET') return response;

    const tokens = readTokens();
    if (!tokens?.refresh) return response;

    const access = await refreshAccessToken();
    if (access === null) return response;

    request.headers.set('Authorization', `Bearer ${access}`);
    return fetch(request);
  },
};

export const api = createClient<paths>({
  baseUrl: API_ORIGIN,
  // fetch берётся в момент запроса, а не при импорте модуля: иначе клиент
  // запомнит функцию, которая была в globalThis при загрузке файла, и в тестах
  // MSW не сможет перехватить запросы (они уйдут в реальную сеть).
  fetch: (input: Request) => globalThis.fetch(input),
});
api.use(authMiddleware);

interface FetchResult<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/**
 * Разворачивает ответ клиента: возвращает данные или бросает `ApiError`.
 *
 * Принимает и промис, и уже разрешённый ответ — так функции эндпоинтов
 * выглядят как `return unwrap(api.GET(...))` без промежуточной переменной.
 */
export async function unwrap<T>(result: Promise<FetchResult<T>> | FetchResult<T>): Promise<T> {
  const resolved = await result;
  if (!resolved.response.ok || resolved.error !== undefined) {
    throw parseErrorBody(resolved.response.status, resolved.error);
  }
  if (resolved.data === undefined) {
    throw new ApiError(resolved.response.status, 'Сервер вернул пустой ответ.');
  }
  return resolved.data;
}

/** Вход по логину и паролю: сохраняет пару токенов и возвращает access. */
export async function login(credentials: Credentials): Promise<string> {
  const response = await fetch(`${API_ORIGIN}${TOKEN_ENDPOINT}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(credentials),
  });

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw parseErrorBody(response.status, body);
  }

  const data: unknown = await response.json();
  const access =
    typeof data === 'object' && data !== null && 'access' in data
      ? (data as { access: unknown }).access
      : undefined;
  const refresh =
    typeof data === 'object' && data !== null && 'refresh' in data
      ? (data as { refresh: unknown }).refresh
      : undefined;

  if (typeof access !== 'string' || typeof refresh !== 'string') {
    throw new ApiError(response.status, 'Сервер вернул неполную пару токенов.');
  }

  saveTokens({ access, refresh });
  return access;
}

export function logout(): void {
  clearTokens();
}
