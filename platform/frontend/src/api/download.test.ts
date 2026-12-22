/**
 * Скачивание файлов (расширение Р4).
 *
 * Проверяется то, из-за чего этот модуль и появился: файл запрашивается
 * с токеном, имя берётся из ответа сервера, а ошибка разбирается так же, как
 * у обычных запросов.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { fileUrl, filenameFrom, fetchFile } from './download';
import { ApiError } from './errors';
import { saveTokens } from './tokens';
import { urls } from '../test/msw/handlers';
import { server } from '../test/msw/server';

describe('имя файла из заголовка', () => {
  it('читает имя в кавычках и без них', () => {
    expect(filenameFrom('attachment; filename="documents-2026-12-22.csv"', 'file')).toBe(
      'documents-2026-12-22.csv',
    );
    expect(filenameFrom('attachment; filename=stock.csv', 'file')).toBe('stock.csv');
  });

  it('возвращает запасное имя, если заголовка нет', () => {
    expect(filenameFrom(null, 'export.csv')).toBe('export.csv');
  });
});

describe('адрес файла', () => {
  it('собирает адрес и пропускает пустые параметры', () => {
    const url = fileUrl('/api/documents/export/', {
      export: 'csv',
      search: '',
      status: undefined,
      page: 2,
    });

    expect(url).toContain('/api/documents/export/');
    expect(url).toContain('export=csv');
    expect(url).toContain('page=2');
    expect(url).not.toContain('search=');
    expect(url).not.toContain('status=');
  });
});

describe('fetchFile', () => {
  it('отправляет токен и отдаёт файл с именем от сервера', async () => {
    saveTokens({ access: 'access-storekeeper', refresh: 'refresh-storekeeper' });

    const file = await fetchFile('/api/documents/export/', { export: 'csv' });

    expect(file.filename).toBe('documents-2026-12-22.csv');
    await expect(file.blob.text()).resolves.toContain('IN-DEMO-0009');
  });

  it('передаёт формат выгрузки в запрос', async () => {
    let seenUrl = '';
    server.use(
      http.get(urls.documentsExport, ({ request }) => {
        seenUrl = request.url;
        return new HttpResponse('ok', {
          headers: { 'Content-Disposition': 'attachment; filename="export.xlsx"' },
        });
      }),
    );

    const file = await fetchFile('/api/documents/export/', { export: 'xlsx' });

    expect(seenUrl).toContain('export=xlsx');
    expect(file.filename).toBe('export.xlsx');
  });

  it('на отказ сервера бросает ApiError с текстом сервера', async () => {
    server.use(
      http.get(urls.documentsExport, () =>
        HttpResponse.json({ detail: 'Недостаточно прав.' }, { status: 403 }),
      ),
    );

    await expect(fetchFile('/api/documents/export/')).rejects.toBeInstanceOf(ApiError);
    await expect(fetchFile('/api/documents/export/')).rejects.toMatchObject({
      status: 403,
      message: 'Недостаточно прав.',
    });
  });
});
