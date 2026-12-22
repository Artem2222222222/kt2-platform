/**
 * Клиент API: обновление истёкшего access-токена (Ф4, негативная проверка
 * «истёкший access — приложение продолжает работать»).
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { API_ORIGIN, isAccessTokenFresh, tokenExpiresAt } from './client';
import { listStock } from './endpoints';
import { readTokens, saveTokens } from './tokens';
import { urls } from '../test/msw/handlers';
import { server } from '../test/msw/server';

/** Собирает JWT с нужным сроком жизни: подпись не проверяется на клиенте. */
function fakeJwt(expSeconds: number): string {
  const payload = btoa(JSON.stringify({ exp: expSeconds }))
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `header.${payload}.signature`;
}

const expiredAccess = fakeJwt(Math.floor(Date.now() / 1000) - 60);
const validAccess = fakeJwt(Math.floor(Date.now() / 1000) + 3600);

describe('токены', () => {
  it('читает exp из JWT и считает истёкший токен несвежим', () => {
    expect(tokenExpiresAt(expiredAccess)).not.toBeNull();
    expect(isAccessTokenFresh(expiredAccess)).toBe(false);
    expect(isAccessTokenFresh(validAccess)).toBe(true);
  });

  it('токен без читаемого exp считает рабочим: решает сервер', () => {
    expect(tokenExpiresAt('не-jwt')).toBeNull();
    expect(isAccessTokenFresh('не-jwt')).toBe(true);
  });
});

describe('клиент API', () => {
  it('обновляет истёкший access до запроса и продолжает работу', async () => {
    saveTokens({ access: expiredAccess, refresh: 'refresh-storekeeper' });

    let seenAuthorization: string | null = null;
    server.use(
      http.get(urls.stock, ({ request }) => {
        seenAuthorization = request.headers.get('Authorization');
        return HttpResponse.json({ count: 0, next: null, previous: null, results: [] });
      }),
    );

    const data = await listStock({});

    expect(data.count).toBe(0);
    expect(seenAuthorization).toBe('Bearer access-refreshed');
    // В хранилище осталась новая пара: старый refresh не потерян.
    expect(readTokens()).toEqual({ access: 'access-refreshed', refresh: 'refresh-storekeeper' });
  });

  it('если refresh больше не принимается, токены стираются', async () => {
    saveTokens({ access: expiredAccess, refresh: 'refresh-storekeeper' });
    server.use(
      http.post(urls.refresh, () => HttpResponse.json({ detail: 'Токен отозван.' }, { status: 401 })),
      // Как настоящий сервер: без заголовка авторизации данные не отдаются,
      // поэтому запрос после неудачного обновления действительно падает.
      http.get(urls.stock, ({ request }) =>
        request.headers.get('Authorization')
          ? HttpResponse.json({ count: 0, next: null, previous: null, results: [] })
          : HttpResponse.json({ detail: 'Учетные данные не были предоставлены.' }, { status: 401 }),
      ),
    );

    await expect(listStock({})).rejects.toMatchObject({ status: 401 });
    expect(readTokens()).toBeNull();
  });

  it('свежий access уходит в заголовке без обращения к refresh', async () => {
    saveTokens({ access: validAccess, refresh: 'refresh-storekeeper' });

    let refreshCalls = 0;
    let seenAuthorization: string | null = null;
    server.use(
      http.post(urls.refresh, () => {
        refreshCalls += 1;
        return HttpResponse.json({ access: 'другой' });
      }),
      http.get(urls.stock, ({ request }) => {
        seenAuthorization = request.headers.get('Authorization');
        return HttpResponse.json({ count: 0, next: null, previous: null, results: [] });
      }),
    );

    await listStock({});

    expect(refreshCalls).toBe(0);
    expect(seenAuthorization).toBe(`Bearer ${validAccess}`);
    expect(API_ORIGIN).toBe('http://localhost:8001');
  });
});
