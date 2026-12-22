/**
 * Подписи, форматы и словари статусов.
 *
 * Тексты статусов приходят с сервера (`status_display`), но нужны и до ответа:
 * в оптимистичном обновлении (Ф4), в фильтрах и в бейджах. Значения — ровно те,
 * что в схеме OpenAPI: `DocumentStatusEnum`, `InventoryStatusEnum` и т.д.
 */
import type {
  DocumentStatus,
  DocumentType,
  InventoryStatus,
  MovementKind,
  ProductUnit,
} from '../api/types';

export const DOCUMENT_STATUS_LABEL: Record<DocumentStatus, string> = {
  draft: 'Черновик',
  posted: 'Проведён',
  cancelled: 'Отменён',
};

export const DOCUMENT_TYPE_LABEL: Record<DocumentType, string> = {
  income: 'Приход',
  outcome: 'Расход',
  adjustment: 'Расхождение',
};

/** Подписи кнопок переходов: значение — целевой статус из `allowed_transitions`. */
export const TRANSITION_LABEL: Record<DocumentStatus, string> = {
  posted: 'Провести',
  cancelled: 'Отменить',
  draft: 'Вернуть в черновик',
};

export const DOCUMENT_STATUS_TONE: Record<DocumentStatus, 'neutral' | 'success' | 'danger'> = {
  draft: 'neutral',
  posted: 'success',
  cancelled: 'danger',
};

export const INVENTORY_STATUS_LABEL: Record<InventoryStatus, string> = {
  draft: 'Черновик',
  in_progress: 'Идёт подсчёт',
  completed: 'Завершена',
  cancelled: 'Отменена',
};

export const INVENTORY_STATUS_TONE: Record<InventoryStatus, 'neutral' | 'success' | 'danger' | 'info'> =
  {
    draft: 'neutral',
    in_progress: 'info',
    completed: 'success',
    cancelled: 'danger',
  };

export const MOVEMENT_KIND_LABEL: Record<MovementKind, string> = {
  income: 'Приход по документу',
  outcome: 'Расход по документу',
  inventory: 'Корректировка по инвентаризации',
  cancel_income: 'Отмена прихода',
  cancel_outcome: 'Отмена расхода',
};

export const PRODUCT_UNIT_LABEL: Record<ProductUnit, string> = {
  piece: 'шт',
  kg: 'кг',
  liter: 'л',
  pack: 'упак',
};

export const PRODUCT_UNITS = Object.keys(PRODUCT_UNIT_LABEL) as ProductUnit[];

/** Количество товара: три знака после запятой, лишние нули не показываем. */
export function formatQuantity(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const parsed = typeof value === 'number' ? value : Number.parseFloat(value);
  if (!Number.isFinite(parsed)) return '—';
  return parsed.toLocaleString('ru-RU', { maximumFractionDigits: 3 });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
