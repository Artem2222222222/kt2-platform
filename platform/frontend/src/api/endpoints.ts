/**
 * Функции-обёртки над типизированным клиентом: по одной на эндпоинт.
 *
 * Типы параметров списков берутся прямо из схемы (`paths[...]["get"]["parameters"]`),
 * поэтому фильтр, которого нет в API, не скомпилируется, а переименование
 * параметра на бэкенде ломает `tsc -b` (Ф2).
 */
import { api, unwrap } from './client';
import type { paths } from './schema';
import type {
  AuditRecordDto,
  DepartmentDto,
  DocumentDto,
  DocumentTransitionInput,
  DocumentWriteInput,
  EmployeeDto,
  InventoryCompleteInput,
  InventoryDto,
  InventoryLineCreateInput,
  InventoryLineDto,
  InventoryWriteInput,
  Paginated,
  PickCellsInput,
  PickCellsResultDto,
  ProductDto,
  ProductInput,
  StockItemDto,
  StockMovementDto,
  UserDto,
  WarehouseCellDto,
  WarehouseCellInput,
  WarehouseStatsDto,
} from './types';

type Operation<P extends keyof paths, M extends keyof paths[P]> = NonNullable<paths[P][M]>;

export type ProductsQuery = NonNullable<Operation<'/api/products/', 'get'>['parameters']['query']>;
export type CellsQuery = NonNullable<Operation<'/api/cells/', 'get'>['parameters']['query']>;
export type StockQuery = NonNullable<Operation<'/api/stock/', 'get'>['parameters']['query']>;
export type MovementsQuery = NonNullable<Operation<'/api/movements/', 'get'>['parameters']['query']>;
export type DocumentsQuery = NonNullable<Operation<'/api/documents/', 'get'>['parameters']['query']>;
export type InventoriesQuery = NonNullable<
  Operation<'/api/inventories/', 'get'>['parameters']['query']
>;
export type EmployeesQuery = NonNullable<Operation<'/api/employees/', 'get'>['parameters']['query']>;
export type DepartmentsQuery = NonNullable<
  Operation<'/api/departments/', 'get'>['parameters']['query']
>;
export type AuditQuery = NonNullable<Operation<'/api/audit/', 'get'>['parameters']['query']>;

/** Текущий пользователь и его роли — по этому ответу строится меню. */
export function fetchCurrentUser(): Promise<UserDto> {
  return unwrap(api.GET('/api/auth/me/', {}));
}

export function fetchWarehouseStats(): Promise<WarehouseStatsDto> {
  return unwrap(api.GET('/api/warehouse/stats/', {}));
}

// --------------------------------------------------------------------------- //
// Справочники
// --------------------------------------------------------------------------- //

export function listProducts(query: ProductsQuery): Promise<Paginated<ProductDto>> {
  return unwrap(api.GET('/api/products/', { params: { query } }));
}

export function fetchProduct(id: number): Promise<ProductDto> {
  return unwrap(api.GET('/api/products/{id}/', { params: { path: { id } } }));
}

export function createProduct(body: ProductInput): Promise<ProductDto> {
  return unwrap(api.POST('/api/products/', { body }));
}

export function updateProduct(id: number, body: ProductInput): Promise<ProductDto> {
  return unwrap(api.PUT('/api/products/{id}/', { params: { path: { id } }, body }));
}

export function listCells(query: CellsQuery): Promise<Paginated<WarehouseCellDto>> {
  return unwrap(api.GET('/api/cells/', { params: { query } }));
}

export function createCell(body: WarehouseCellInput): Promise<WarehouseCellDto> {
  return unwrap(api.POST('/api/cells/', { body }));
}

export function updateCell(id: number, body: WarehouseCellInput): Promise<WarehouseCellDto> {
  return unwrap(api.PUT('/api/cells/{id}/', { params: { path: { id } }, body }));
}

// --------------------------------------------------------------------------- //
// Остатки и история движения
// --------------------------------------------------------------------------- //

export function listStock(query: StockQuery): Promise<Paginated<StockItemDto>> {
  return unwrap(api.GET('/api/stock/', { params: { query } }));
}

export function listMovements(query: MovementsQuery): Promise<Paginated<StockMovementDto>> {
  return unwrap(api.GET('/api/movements/', { params: { query } }));
}

// --------------------------------------------------------------------------- //
// Документы
// --------------------------------------------------------------------------- //

export function listDocuments(query: DocumentsQuery): Promise<Paginated<DocumentDto>> {
  return unwrap(api.GET('/api/documents/', { params: { query } }));
}

export function fetchDocument(id: number): Promise<DocumentDto> {
  return unwrap(api.GET('/api/documents/{id}/', { params: { path: { id } } }));
}

/**
 * Создание черновика.
 *
 * Схема описывает ответ как `DocumentWrite` (сериализатор записи), хотя вью
 * отдаёт карточку документа, поэтому идентификатор из ответа фронтенд не
 * использует: после создания список инвалидируется, и новый документ
 * оказывается сверху (сортировка по умолчанию — `-created_at`).
 */
export async function createDocument(body: DocumentWriteInput): Promise<void> {
  await unwrap(api.POST('/api/documents/', { body }));
}

/** Правка черновика: ответ тоже описан как `DocumentWrite`, данные перечитываются. */
export async function updateDocument(id: number, body: DocumentWriteInput): Promise<void> {
  await unwrap(api.PUT('/api/documents/{id}/', { params: { path: { id } }, body }));
}

/** Проведение документа. Доступно, только если `posted` есть в `allowed_transitions`. */
export function postDocument(id: number, body: DocumentTransitionInput): Promise<DocumentDto> {
  return unwrap(api.POST('/api/documents/{id}/post/', { params: { path: { id } }, body }));
}

/** Отмена документа. Доступна, только если `cancelled` есть в `allowed_transitions`. */
export function cancelDocument(id: number, body: DocumentTransitionInput): Promise<DocumentDto> {
  return unwrap(api.POST('/api/documents/{id}/cancel/', { params: { path: { id } }, body }));
}

/**
 * Предварительный подбор ячеек под расход: ничего не меняет, только план.
 *
 * Схема описывает ответ как постраничный список, а сервер отдаёт обычный массив
 * (`Response([...])` в `DocumentViewSet.pick_cells`). Проверено прямым запросом
 * к API; разбор терпит обе формы, чтобы фронтенд не сломался, если схему
 * поправят на бэкенде annotation-ом `extend_schema`.
 */
export async function pickCells(body: PickCellsInput): Promise<PickCellsResultDto[]> {
  const response = (await unwrap(
    api.POST('/api/documents/pick-cells/', { body }),
  )) as Paginated<PickCellsResultDto> | PickCellsResultDto[];

  return Array.isArray(response) ? response : response.results;
}

// --------------------------------------------------------------------------- //
// Инвентаризация
// --------------------------------------------------------------------------- //

export function listInventories(query: InventoriesQuery): Promise<Paginated<InventoryDto>> {
  return unwrap(api.GET('/api/inventories/', { params: { query } }));
}

export function fetchInventory(id: number): Promise<InventoryDto> {
  return unwrap(api.GET('/api/inventories/{id}/', { params: { path: { id } } }));
}

/** Создание инвентаризации. Ответ схемы — write-сериализатор, список перечитывается. */
export async function createInventory(body: InventoryWriteInput): Promise<void> {
  await unwrap(api.POST('/api/inventories/', { body }));
}

export function startInventory(id: number): Promise<InventoryDto> {
  return unwrap(api.POST('/api/inventories/{id}/start/', { params: { path: { id } } }));
}

export function completeInventory(
  id: number,
  body: InventoryCompleteInput,
): Promise<InventoryDto> {
  return unwrap(api.POST('/api/inventories/{id}/complete/', { params: { path: { id } }, body }));
}

export function addInventoryLine(
  id: number,
  body: InventoryLineCreateInput,
): Promise<InventoryLineDto> {
  return unwrap(api.POST('/api/inventories/{id}/lines/', { params: { path: { id } }, body }));
}

export function cancelInventory(id: number, body: DocumentTransitionInput): Promise<InventoryDto> {
  return unwrap(api.POST('/api/inventories/{id}/cancel/', { params: { path: { id } }, body }));
}

// --------------------------------------------------------------------------- //
// Справочники сотрудников (только администратор)
// --------------------------------------------------------------------------- //

export function listEmployees(query: EmployeesQuery): Promise<Paginated<EmployeeDto>> {
  return unwrap(api.GET('/api/employees/', { params: { query } }));
}

export function listDepartments(query: DepartmentsQuery): Promise<Paginated<DepartmentDto>> {
  return unwrap(api.GET('/api/departments/', { params: { query } }));
}

// --------------------------------------------------------------------------- //
// Журнал аудита (расширение Р9)
// --------------------------------------------------------------------------- //

/** Журнал действий: доступен только администратору. */
export function listAudit(query: AuditQuery): Promise<Paginated<AuditRecordDto>> {
  return unwrap(api.GET('/api/audit/', { params: { query } }));
}
