/**
 * Тестовые данные: те же формы, что отдаёт API (типы взяты из схемы).
 *
 * Фикстуры собраны в одном месте, чтобы тесты компонентов, хуков и маршрутов
 * работали с одинаковыми объектами и не расходились в ожиданиях.
 */
import type {
  AuditRecordDto,
  DocumentDto,
  InventoryDto,
  Paginated,
  ProductDto,
  StockItemDto,
  StockMovementDto,
  UserDto,
  WarehouseCellDto,
  WarehouseStatsDto,
} from '../api/types';

/** Адрес API в тестах: задан в `test.env` файла `vite.config.ts`. */
export const API_ORIGIN = 'http://localhost:8001';

export const storekeeperUser: UserDto = {
  id: 2,
  username: 'storekeeper',
  first_name: 'Иван',
  last_name: 'Петров',
  email: 'storekeeper@example.com',
  roles: ['Кладовщик'],
  is_superuser: false,
};

export const logistUser: UserDto = {
  id: 3,
  username: 'logist',
  first_name: 'Ольга',
  last_name: 'Логистова',
  email: 'logist@example.com',
  roles: ['Логист'],
  is_superuser: false,
};

export const adminUser: UserDto = {
  id: 1,
  username: 'admin',
  first_name: 'Артём',
  last_name: 'Админов',
  email: 'admin@example.com',
  roles: ['Кладовщик', 'Логист', 'Администратор'],
  is_superuser: true,
};

export const product: ProductDto = {
  id: 1,
  sku: 'SKU-1001',
  name: 'Бумага А4',
  unit: 'pack',
  unit_display: 'упак',
  description: '500 листов',
  is_active: true,
  created_at: '2026-12-01T10:00:00Z',
  total_quantity: 23,
};

export const secondProduct: ProductDto = {
  ...product,
  id: 2,
  sku: 'SKU-1002',
  name: 'Картридж',
  unit: 'piece',
  unit_display: 'шт',
  total_quantity: 4,
};

export const cell: WarehouseCellDto = {
  id: 1,
  code: 'A-01-01',
  zone: 'A',
  capacity: 100,
  is_active: true,
  created_at: '2026-12-01T10:00:00Z',
  used_quantity: 23,
};

export const secondCell: WarehouseCellDto = {
  ...cell,
  id: 2,
  code: 'B-02-02',
  zone: 'B',
  capacity: null,
  used_quantity: 0,
};

export const stockItem: StockItemDto = {
  id: 1,
  product: 1,
  product_sku: 'SKU-1001',
  product_name: 'Бумага А4',
  product_unit: 'pack',
  cell: 1,
  cell_code: 'A-01-01',
  cell_zone: 'A',
  quantity: 23,
  updated_at: '2026-12-20T08:30:00Z',
};

export const movement: StockMovementDto = {
  id: 1,
  kind: 'income',
  kind_display: 'Приход по документу',
  product: 1,
  product_sku: 'SKU-1001',
  product_name: 'Бумага А4',
  cell_from: null,
  cell_from_code: '',
  cell_to: 1,
  cell_to_code: 'A-01-01',
  quantity: 10,
  document: 1,
  document_number: 'IN-DEMO-0001',
  inventory: null,
  inventory_number: '',
  created_by: 2,
  created_by_username: 'storekeeper',
  comment: '',
  created_at: '2026-12-20T08:30:00Z',
};

export const draftDocument: DocumentDto = {
  id: 10,
  number: 'IN-DEMO-0009',
  doc_type: 'income',
  doc_type_display: 'Приход',
  status: 'draft',
  status_display: 'Черновик',
  author: 2,
  author_username: 'storekeeper',
  comment: 'Тестовый черновик',
  attachment: null,
  created_at: '2026-12-20T09:00:00Z',
  posted_at: null,
  cancelled_at: null,
  total_quantity: 5,
  lines: [
    {
      id: 100,
      product: 1,
      product_sku: 'SKU-1001',
      product_name: 'Бумага А4',
      product_unit: 'pack',
      cell: 1,
      cell_code: 'A-01-01',
      quantity: 5,
      direction: 'in',
      direction_display: 'Оприходование',
    },
  ],
  history: [],
  allowed_transitions: ['posted', 'cancelled'],
};

export const postedDocument: DocumentDto = {
  ...draftDocument,
  id: 11,
  number: 'IN-DEMO-0008',
  status: 'posted',
  status_display: 'Проведён',
  posted_at: '2026-12-20T10:00:00Z',
  allowed_transitions: ['cancelled'],
};

export const inventory: InventoryDto = {
  id: 5,
  number: 'INV-2026-0001',
  status: 'in_progress',
  status_display: 'Идёт подсчёт',
  author: 2,
  author_username: 'storekeeper',
  cells: [1],
  cells_count: 1,
  comment: '',
  created_at: '2026-12-20T09:00:00Z',
  started_at: '2026-12-20T09:05:00Z',
  completed_at: null,
  discrepancy_document: null,
  discrepancy_document_number: '',
  lines: [
    {
      id: 50,
      product: 1,
      product_sku: 'SKU-1001',
      product_name: 'Бумага А4',
      cell: 1,
      cell_code: 'A-01-01',
      expected_quantity: 23,
      actual_quantity: null,
      difference: 0,
    },
  ],
};

export const stats: WarehouseStatsDto = {
  products: 8,
  cells: 10,
  stock_positions: 12,
  documents_draft: 3,
  documents_posted: 5,
  inventories_open: 2,
  movements: 40,
};

/** Запись журнала аудита (расширение Р9): проведение документа кладовщиком. */
export const auditRecord: AuditRecordDto = {
  id: 1,
  created_at: '2026-12-22T10:15:00Z',
  actor: 2,
  actor_name: 'storekeeper',
  action: 'posted',
  action_display: 'Проведение',
  entity: 'Документ',
  object_id: '10',
  object_repr: 'IN-DEMO-0009 (Приход, Проведён)',
  changes: {},
  comment: 'Проведён по накладной',
};

/** Ответ DRF: постраничный список. */
export function paginated<T>(results: T[], count = results.length): Paginated<T> {
  return { count, next: null, previous: null, results };
}
