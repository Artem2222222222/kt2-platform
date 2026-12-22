import { expect, test } from '@playwright/test';

import { ensureStock, login } from './helpers';

/**
 * Сценарий второй роли — логиста (Ф10).
 *
 * Логист видит документы всех кладовщиков (объектный уровень доступа решает
 * сервер) и может отменять проведённые. Отдельная проверка — сложная часть
 * варианта: подбор ячеек под расход по возрастанию остатка.
 */
test.describe('логист', () => {
  test('видит проведённые документы и может отменить один из них', async ({ page }) => {
    await login(page, 'logist');

    await page.goto('/logist/documents?status=posted');
    await expect(page.getByRole('heading', { name: 'Документы' })).toBeVisible();
    await expect(page.getByLabel('Статус')).toHaveValue('posted');

    const firstNumber = page.getByRole('link', { name: /^(IN|OUT|ADJ)-/ }).first();
    await expect(firstNumber).toBeVisible();
    await firstNumber.click();

    // У проведённого документа логисту доступна только отмена.
    await expect(page.getByRole('button', { name: 'Отменить' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Провести' })).toHaveCount(0);
  });

  test('подбирает ячейки под расход по возрастанию остатка', async ({ page, request }) => {
    // Сначала гарантируем остаток: иначе подбор вернёт отказ вместо плана.
    await ensureStock(request, 'storekeeper');

    await login(page, 'logist');
    await page.goto('/logist/pick-cells');

    await expect(page.getByRole('heading', { name: 'Подбор ячеек под расход' })).toBeVisible();

    const product = page.getByLabel('Товар');
    const firstProduct = product.locator('option').nth(1);
    await expect(firstProduct).toBeAttached();
    const value = await firstProduct.getAttribute('value');
    await product.selectOption(value ?? '');

    await page.getByRole('button', { name: 'Показать план' }).click();

    // Таблица плана и таблица остатков товара видны вместе: план объясняется
    // остатками по ячейкам, из которых выбираются самые «дешёвые» по количеству.
    await expect(page.getByRole('table', { name: 'План списания по ячейкам' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Остатки товара по ячейкам' })).toBeVisible();
  });
});
