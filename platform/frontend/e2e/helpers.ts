import { expect, type Page } from '@playwright/test';

/**
 * Общие шаги сценариев: вход и переход в раздел роли.
 *
 * Логины демонстрационных пользователей совпадают с `seed_demo` и описаны
 * в README — e2e проверяют то же, что увидит проверяющий.
 */
export const USERS = {
  storekeeper: { username: 'storekeeper', password: 'Sklad-2026!' },
  logist: { username: 'logist', password: 'Logist-2026!' },
  admin: { username: 'admin', password: 'Admin-2026!' },
} as const;

export async function login(page: Page, user: keyof typeof USERS): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Логин').fill(USERS[user].username);
  await page.getByLabel('Пароль').fill(USERS[user].password);
  await page.getByRole('button', { name: 'Войти' }).click();
  // Признак входа: в шапке раздела есть кнопка «Выйти».
  await expect(page.getByRole('button', { name: 'Выйти' })).toBeVisible();
}

/**
 * Готовит остаток товара, который список подбора покажет первым.
 *
 * Сценарии проверяют интерфейс, а не данные: если товар уже израсходован
 * прошлыми прогонами, подбор вернул бы отказ «не хватает товара» вместо плана.
 * Поэтому перед проверкой документ прихода проводится через API.
 */
export async function ensureStock(
  api: import('@playwright/test').APIRequestContext,
  user: keyof typeof USERS,
  quantity = '50',
): Promise<{ number: string; sku: string }> {
  const tokenResponse = await api.post('/api/auth/token/', { data: USERS[user] });
  if (!tokenResponse.ok()) throw new Error('не удалось получить токен для подготовки данных');
  const { access } = (await tokenResponse.json()) as { access: string };
  const headers = { Authorization: `Bearer ${access}` };

  // Тот же порядок, что и в форме: сначала по артикулу.
  const products = (await (
    await api.get('/api/products/?page_size=1&ordering=sku', { headers })
  ).json()) as { results: { id: number; sku: string }[] };
  const cells = (await (
    await api.get('/api/cells/?page_size=1&ordering=zone', { headers })
  ).json()) as { results: { id: number }[] };

  const topProduct = products.results[0];
  const topCell = cells.results[0];
  if (!topProduct || !topCell) throw new Error('в демо-данных нет товаров или ячеек');

  const created = await api.post('/api/documents/', {
    headers,
    data: {
      doc_type: 'income',
      comment: 'Подготовка остатка для e2e',
      lines: [{ product: topProduct.id, cell: topCell.id, quantity }],
    },
  });
  if (!created.ok()) throw new Error('не удалось создать приход для подготовки данных');
  const document = (await created.json()) as { id: number; number: string };

  const posted = await api.post(`/api/documents/${document.id}/post/`, {
    headers,
    data: { comment: 'Приход для e2e-сценария' },
  });
  if (!posted.ok()) throw new Error('не удалось провести приход для подготовки данных');

  return { number: document.number, sku: topProduct.sku };
}
