/**
 * Кнопки выгрузки (расширение Р4).
 *
 * Проверяется, что кнопка запрашивает именно выбранный формат, что файл
 * действительно отдаётся браузеру и что ошибка сервера видна пользователю.
 */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ExportButtons } from './ExportButtons';
import { renderWithProviders } from '../test/renderWithProviders';
import { urls } from '../test/msw/handlers';
import { server } from '../test/msw/server';

describe('ExportButtons', () => {
  beforeEach(() => {
    // В jsdom нет объектных ссылок: подменяем их, чтобы проверить сам факт
    // передачи файла браузеру.
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:test');
    globalThis.URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('скачивает CSV и отдаёт файл браузеру', async () => {
    const user = userEvent.setup();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    let seenUrl = '';
    server.use(
      http.get(urls.documentsExport, ({ request }) => {
        seenUrl = request.url;
        return new HttpResponse('Номер;Тип\r\nIN-DEMO-0009;Приход\r\n', {
          headers: { 'Content-Disposition': 'attachment; filename="documents-2026-12-22.csv"' },
        });
      }),
    );

    renderWithProviders(<ExportButtons path="/api/documents/export/" fallbackName="documents.csv" />);
    await user.click(screen.getByRole('button', { name: 'Выгрузить CSV' }));

    await waitFor(() => {
      expect(click).toHaveBeenCalled();
    });
    expect(seenUrl).toContain('export=csv');
    expect(globalThis.URL.createObjectURL).toHaveBeenCalled();
  });

  it('запрашивает Excel, когда нажата вторая кнопка', async () => {
    const user = userEvent.setup();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    let seenUrl = '';
    server.use(
      http.get(urls.documentsExport, ({ request }) => {
        seenUrl = request.url;
        return new HttpResponse('xlsx', {
          headers: { 'Content-Disposition': 'attachment; filename="documents.xlsx"' },
        });
      }),
    );

    renderWithProviders(<ExportButtons path="/api/documents/export/" />);
    await user.click(screen.getByRole('button', { name: 'Выгрузить Excel' }));

    await waitFor(() => {
      expect(seenUrl).toContain('export=xlsx');
    });
  });

  it('показывает отказ сервера', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(urls.documentsExport, () =>
        HttpResponse.json({ detail: 'Недостаточно прав.' }, { status: 403 }),
      ),
    );

    renderWithProviders(<ExportButtons path="/api/documents/export/" />);
    await user.click(screen.getByRole('button', { name: 'Выгрузить CSV' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Недостаточно прав.');
  });
});
