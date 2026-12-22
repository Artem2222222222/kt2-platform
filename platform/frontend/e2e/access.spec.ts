import { expect, test } from '@playwright/test';

import { login } from './helpers';

/**
 * Негативные сценарии доступа (Ф3, Ф10).
 *
 * Проверяется, что защита стоит в загрузчиках маршрутов: аноним не видит
 * разделов вовсе, а чужая роль получает страницу «Нет доступа», а не пустой
 * экран или ошибку. Права всё равно проверяет сервер — здесь проверяется
 * только то, что интерфейс не показывает чужие данные.
 */
test.describe('доступ', () => {
  test('анонима перебрасывает на форму входа и запоминает адрес', async ({ page }) => {
    await page.goto('/storekeeper/documents');

    await expect(page).toHaveURL(/\/login\?next=/);
    await expect(page.getByRole('heading', { name: 'Склад (WMS)' })).toBeVisible();
  });

  test('кладовщику закрыт раздел администратора', async ({ page }) => {
    await login(page, 'storekeeper');

    await page.goto('/administrator/employees');

    await expect(page.getByRole('heading', { name: 'Нет доступа' })).toBeVisible();
    await expect(page).toHaveURL(/\/forbidden$/);
  });

  test('неизвестный адрес отдаёт страницу «не найдено»', async ({ page }) => {
    await login(page, 'storekeeper');

    await page.goto('/storekeeper/такого-раздела-нет');

    await expect(page.getByRole('heading', { name: 'Страница не найдена' })).toBeVisible();
  });
});
