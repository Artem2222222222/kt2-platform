import { expect, test } from '@playwright/test';

import { ensureStock, login } from './helpers';

/**
 * Журнал действий (расширение Р9) — сценарий администратора.
 *
 * Данные готовятся через API: кладовщик создаёт документ и проводит его, после
 * чего администратор должен увидеть эту запись в журнале. Так сценарий не
 * зависит от того, что успели сделать другие тесты.
 */
test.describe('журнал действий', () => {
  test('администратор видит в журнале проведение документа', async ({ page, request }) => {
    const document = await ensureStock(request, 'storekeeper', '2');

    await login(page, 'admin');
    await page.goto('/administrator/audit?action=posted');

    const table = page.getByRole('table', { name: 'Журнал действий' });
    await expect(table).toBeVisible();
    await expect(page.getByLabel('Действие')).toHaveValue('posted');
    // Запись о проведении: объект, автор и комментарий перехода.
    await expect(table.getByText(document.number, { exact: false }).first()).toBeVisible();
    await expect(table.getByText('Приход для e2e-сценария').first()).toBeVisible();
    await expect(table.getByText('storekeeper').first()).toBeVisible();
  });

  test('журнал закрыт для кладовщика', async ({ page }) => {
    await login(page, 'storekeeper');

    await page.goto('/administrator/audit');

    await expect(page.getByRole('heading', { name: 'Нет доступа' })).toBeVisible();
  });
});
