/**
 * Типы предметной области, выведенные из схемы OpenAPI.
 *
 * Ни один тип здесь не написан руками: всё это псевдонимы над
 * `components["schemas"][...]` из сгенерированного `schema.d.ts`. Если бэкенд
 * переименует поле и типы не перегенерируют, сборка упадёт на `npm run build`
 * (проверка `api:types:check`) или на `tsc -b` — это требование Ф2.
 */
import type { components } from './schema';

type Schemas = components['schemas'];

export type UserDto = Schemas['User'];
export type ProductDto = Schemas['Product'];
export type ProductInput = Schemas['ProductRequest'];
export type WarehouseCellDto = Schemas['WarehouseCell'];
export type WarehouseCellInput = Schemas['WarehouseCellRequest'];
export type StockItemDto = Schemas['StockItem'];
export type StockMovementDto = Schemas['StockMovement'];
export type AuditRecordDto = Schemas['AuditRecord'];
/**
 * Изменения записи аудита: `{"Название поля": [было, стало]}`.
 *
 * В схеме это `unknown`: содержимое зависит от модели, поэтому точный тип
 * задаётся здесь — иначе на экране аудита пришлось бы работать с `any`.
 */
export type AuditChanges = Record<string, [string | null, string | null]>;
export type DocumentDto = Schemas['Document'];
export type DocumentLineDto = Schemas['DocumentLine'];
export type DocumentStatusLogDto = Schemas['DocumentStatusLog'];
export type DocumentWriteInput = Schemas['DocumentWriteRequest'];
export type DocumentLineWriteInput = Schemas['DocumentLineWriteRequest'];
export type DocumentTransitionInput = Schemas['DocumentTransitionRequest'];
export type InventoryDto = Schemas['Inventory'];
export type InventoryLineDto = Schemas['InventoryLine'];
export type InventoryWriteInput = Schemas['InventoryWriteRequest'];
export type InventoryCompleteInput = Schemas['InventoryCompleteRequest'];
export type InventoryLineCreateInput = Schemas['InventoryLineCreateRequest'];
export type PickCellsInput = Schemas['PickCellsRequest'];
export type PickCellsResultDto = Schemas['PickCellsResult'];
export type WarehouseStatsDto = Schemas['WarehouseStats'];
export type EmployeeDto = Schemas['Employee'];
export type DepartmentDto = Schemas['Department'];

export type DocumentType = Schemas['DocumentTypeEnum'];
export type DocumentStatus = Schemas['DocumentStatusEnum'];
export type InventoryStatus = Schemas['InventoryStatusEnum'];
export type MovementKind = Schemas['MovementKindEnum'];
export type ProductUnit = Schemas['ProductUnitEnum'];

/** Ответ постраничного списка DRF: одинаков у всех списков платформы. */
export interface Paginated<T> {
  count: number;
  next?: string | null;
  previous?: string | null;
  results: T[];
}

/** Строка списка в адресе: значения всегда строки, кроме номера страницы. */
export type ListQuery = Record<string, string | number | boolean | undefined>;
