import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { login } from './helpers';

/**
 * Выгрузки (расширение Р4) — сценарий кладовщика.
 *
 * Проверяется полный путь: файл формирует сервер, браузер получает его с токеном
 * и сохраняет под именем из `Content-Disposition`, а печатная форма открывается
 * отдельной вкладкой.
 */
test.describe('выгрузки', () => {
  test('скачивает список документов в CSV и Excel', async ({ page }) => {
    await login(page, 'storekeeper');
    await page.goto('/storekeeper/documents');

    const csvDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Выгрузить CSV' }).click();
    const csv = await csvDownload;

    expect(csv.suggestedFilename()).toMatch(/^documents-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(await csv.failure()).toBeNull();
    const csvPath = await csv.path();
    expect(csvPath).not.toBeNull();
    // BOM и точка с запятой: файл открывается в Excel без «кракозябр».
    const csvText = await readFile(csvPath as string, 'utf8');
    expect(csvText.startsWith('\ufeff')).toBe(true);
    expect(csvText).toContain('Номер;');

    const xlsxDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Выгрузить Excel' }).click();
    const xlsx = await xlsxDownload;

    expect(xlsx.suggestedFilename()).toMatch(/^documents-\d{4}-\d{2}-\d{2}\.xlsx$/);
    expect(await xlsx.failure()).toBeNull();
  });

  test('открывает печатную форму документа отдельной вкладкой', async ({ page }) => {
    await login(page, 'storekeeper');
    await page.goto('/storekeeper/documents');

    const number = page.getByRole('link', { name: /^(IN|OUT|ADJ)-/ }).first();
    const documentNumber = (await number.textContent())?.trim() ?? '';
    await number.click();
    await expect(page.locator('#lines-title')).toBeVisible();

    const popupPromise = page.waitForEvent('popup');
    await page.getByRole('button', { name: 'Печать' }).click();
    const popup = await popupPromise;

    await expect(popup.getByRole('button', { name: /Печать/ })).toBeVisible();
    await expect(popup.locator('body')).toContainText(documentNumber);
    await expect(popup.locator('body')).toContainText('Итого');
    await expect(popup.locator('body')).toContainText('Сдал');
  });

  test('выгрузка уважает фильтр списка', async ({ page }) => {
    await login(page, 'storekeeper');
    // Берём отбор «отменённые»: в файл не должны попасть черновики.
    await page.goto('/storekeeper/documents?status=cancelled');

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Выгрузить CSV' }).click();
    const file = await download;

    const path = await file.path();
    const text = await readFile(path as string, 'utf8');
    const rows = text.trim().split('\r\n').slice(1);
    // Все строки файла — из выбранного статуса.
    for (const row of rows) {
      expect(row.split(';')[2]).toBe('Отменён');
    }
  });
});
