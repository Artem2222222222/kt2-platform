import { expect, test } from '@playwright/test';

import { login } from './helpers';

/**
 * Основной сценарий главной роли варианта — кладовщика (Ф10).
 *
 * Проверяется полный путь: вход → раздел «Документы» → карточка черновика
 * с позициями и кнопкой проведения. Список фильтруется в адресе, поэтому
 * состояние отбора воспроизводимо: ссылку можно открыть заново.
 */
test.describe('кладовщик', () => {
  test('входит и видит свои документы с фильтром в адресе', async ({ page }) => {
    await login(page, 'storekeeper');

    await page.goto('/storekeeper/documents?status=draft&ordering=-created_at');
    await expect(page.getByRole('heading', { name: 'Документы' })).toBeVisible();

    // Фильтр из адреса применён к форме и к запросу.
    await expect(page.getByLabel('Статус')).toHaveValue('draft');
    await expect(page.getByRole('table', { name: 'Список документов' })).toBeVisible();
    await expect(page.getByRole('row').nth(1)).toBeVisible();
  });

  test('открывает черновик и видит позиции и кнопку проведения', async ({ page }) => {
    await login(page, 'storekeeper');
    await page.goto('/storekeeper/documents?status=draft');

    const firstNumber = page.getByRole('link', { name: /^(IN|OUT|ADJ)-/ }).first();
    await expect(firstNumber).toBeVisible();
    await firstNumber.click();

    await expect(page.locator('#lines-title')).toBeVisible();
    // Кнопка перехода построена по `allowed_transitions`, которые вернул сервер.
    await expect(page.getByRole('button', { name: 'Провести' })).toBeVisible();
  });

  test('кнопка сброса очищает фильтры, а меню роли всегда на виду', async ({ page }) => {
    await login(page, 'storekeeper');

    await page.goto('/storekeeper/documents?status=draft&search=IN&ordering=-number');
    await expect(page.getByLabel('Статус')).toHaveValue('draft');
    await expect(page.getByLabel('Поиск')).toHaveValue('IN');

    // Кнопки «Меню» в шапке быть не должно: навигация видна всегда.
    await expect(page.getByRole('button', { name: 'Меню' })).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: /Разделы роли/ })).toBeVisible();

    await page.getByRole('button', { name: 'Сбросить фильтры' }).click();

    await expect(page).toHaveURL(/\/storekeeper\/documents$/);
    await expect(page.getByLabel('Статус')).toHaveValue('');
    await expect(page.getByLabel('Поиск')).toHaveValue('');
  });
});
