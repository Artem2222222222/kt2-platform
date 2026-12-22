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
