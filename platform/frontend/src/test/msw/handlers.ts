/**
 * Обработчики MSW: тесты не ходят в сеть, а получают ответы, совпадающие по
 * форме с ответами Django (включая постраничные списки и ошибки DRF).
 *
 * Отдельные тесты переопределяют нужный обработчик через `server.use(...)`:
 * так проверяются серверные ошибки 400 и откат оптимистичного обновления.
 */
import { HttpResponse, http } from 'msw';

import {
  API_ORIGIN,
  adminUser,
  auditRecord,
  cell,
  draftDocument,
  inventory,
  logistUser,
  movement,
  paginated,
  postedDocument,
  product,
  secondCell,
  secondProduct,
  stats,
  stockItem,
  storekeeperUser,
} from '../fixtures';

export const urls = {
  token: `${API_ORIGIN}/api/auth/token/`,
  refresh: `${API_ORIGIN}/api/auth/token/refresh/`,
  me: `${API_ORIGIN}/api/auth/me/`,
  stats: `${API_ORIGIN}/api/warehouse/stats/`,
  products: `${API_ORIGIN}/api/products/`,
  cells: `${API_ORIGIN}/api/cells/`,
  stock: `${API_ORIGIN}/api/stock/`,
  movements: `${API_ORIGIN}/api/movements/`,
  documents: `${API_ORIGIN}/api/documents/`,
  pickCells: `${API_ORIGIN}/api/documents/pick-cells/`,
  inventories: `${API_ORIGIN}/api/inventories/`,
  employees: `${API_ORIGIN}/api/employees/`,
  departments: `${API_ORIGIN}/api/departments/`,
  audit: `${API_ORIGIN}/api/audit/`,
  documentsExport: `${API_ORIGIN}/api/documents/export/`,
};

/** Кто «вошёл» в текущем тесте: обработчики подменяют это значение. */
export const session = { user: storekeeperUser };

export function documentDetailUrl(id: number): string {
  return `${API_ORIGIN}/api/documents/${id}/`;
}

export function documentPostUrl(id: number): string {
  return `${API_ORIGIN}/api/documents/${id}/post/`;
}

export function documentCancelUrl(id: number): string {
  return `${API_ORIGIN}/api/documents/${id}/cancel/`;
}

export function inventoryUrl(id: number): string {
  return `${API_ORIGIN}/api/inventories/${id}/`;
}

export function inventoryCompleteUrl(id: number): string {
  return `${API_ORIGIN}/api/inventories/${id}/complete/`;
}

export function inventoryStartUrl(id: number): string {
  return `${API_ORIGIN}/api/inventories/${id}/start/`;
}

export const handlers = [
  http.post(urls.token, async ({ request }) => {
    const body = (await request.json()) as { username?: string; password?: string };
    if (body.username === 'storekeeper' && body.password === 'Sklad-2026!') {
      session.user = storekeeperUser;
      return HttpResponse.json({ access: 'access-storekeeper', refresh: 'refresh-storekeeper' });
    }
    if (body.username === 'logist' && body.password === 'Logist-2026!') {
      session.user = logistUser;
      return HttpResponse.json({ access: 'access-logist', refresh: 'refresh-logist' });
    }
    if (body.username === 'admin' && body.password === 'Admin-2026!') {
      session.user = adminUser;
      return HttpResponse.json({ access: 'access-admin', refresh: 'refresh-admin' });
    }
    return HttpResponse.json({ detail: 'No active account found with the given credentials' }, { status: 401 });
  }),

  http.post(urls.refresh, () => HttpResponse.json({ access: 'access-refreshed' })),

  http.get(urls.me, () => HttpResponse.json(session.user)),

  http.get(urls.stats, () => HttpResponse.json(stats)),

  http.get(urls.products, () => HttpResponse.json(paginated([product, secondProduct]))),

  http.post(urls.products, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...product, ...body, id: 99, total_quantity: 0 }, { status: 201 });
  }),

  http.get(urls.cells, () => HttpResponse.json(paginated([cell, secondCell]))),

  http.get(urls.stock, () => HttpResponse.json(paginated([stockItem]))),

  http.get(urls.movements, () => HttpResponse.json(paginated([movement]))),

  http.get(urls.documents, () => HttpResponse.json(paginated([draftDocument, postedDocument]))),

  http.post(urls.documents, () =>
    HttpResponse.json({ ...draftDocument, id: 42, number: 'IN-2026-0042' }, { status: 201 }),
  ),

  http.post(urls.pickCells, () =>
    HttpResponse.json([
      { cell: 2, cell_code: 'B-02-02', quantity: 2 },
      { cell: 1, cell_code: 'A-01-01', quantity: 13 },
    ]),
  ),

  http.get(documentDetailUrl(draftDocument.id), () => HttpResponse.json(draftDocument)),
  http.get(documentDetailUrl(postedDocument.id), () => HttpResponse.json(postedDocument)),
  http.get(documentDetailUrl(999), () => HttpResponse.json({ detail: 'Не найдено.' }, { status: 404 })),

  http.post(documentPostUrl(draftDocument.id), () =>
    HttpResponse.json({ ...draftDocument, status: 'posted', status_display: 'Проведён' }),
  ),
  http.post(documentCancelUrl(draftDocument.id), () =>
    HttpResponse.json({ ...draftDocument, status: 'cancelled', status_display: 'Отменён' }),
  ),
  http.post(documentCancelUrl(postedDocument.id), () =>
    HttpResponse.json({ ...postedDocument, status: 'cancelled', status_display: 'Отменён' }),
  ),

  http.get(urls.inventories, () => HttpResponse.json(paginated([inventory]))),
  http.get(inventoryUrl(inventory.id), () => HttpResponse.json(inventory)),
  http.post(inventoryStartUrl(inventory.id), () =>
    HttpResponse.json({ ...inventory, status: 'in_progress', status_display: 'Идёт подсчёт' }),
  ),
  http.post(inventoryCompleteUrl(inventory.id), () =>
    HttpResponse.json({
      ...inventory,
      status: 'completed',
      status_display: 'Завершена',
      completed_at: '2026-12-20T11:00:00Z',
      discrepancy_document: 77,
      discrepancy_document_number: 'ADJ-2026-0077',
    }),
  ),

  http.get(urls.employees, () =>
    HttpResponse.json(
      paginated([
        {
          id: 1,
          full_name: 'Иван Петров',
          position: 'Кладовщик',
          hired_at: '2024-01-15',
          department: null,
          department_name: '',
        },
      ]),
    ),
  ),

  http.get(urls.departments, () => HttpResponse.json(paginated([]))),

  // Журнал аудита: только чтение и только администратору.
  http.get(urls.audit, () => HttpResponse.json(paginated([auditRecord]))),

  // Выгрузка документов: сервер отдаёт готовый файл с именем в заголовке.
  http.get(urls.documentsExport, () =>
    new HttpResponse('Номер;Тип;Статус\r\nIN-DEMO-0009;Приход;Проведён\r\n', {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="documents-2026-12-22.csv"',
      },
    }),
  ),
];
