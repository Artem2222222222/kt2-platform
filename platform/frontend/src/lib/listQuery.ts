/**
 * Состояние списков живёт в адресе (Ф6): фильтры, поиск, сортировка и страница.
 *
 * Из этого файла его читают и загрузчики маршрутов (чтобы предзагрузить данные —
 * Ф4), и компоненты (чтобы отрисовать таблицу), поэтому логика разбора одна.
 * Объект запроса к API всегда собирается через `toApiQuery`: он выбрасывает
 * пустые значения и сортирует ключи, иначе два одинаковых по смыслу адреса
 * дали бы разные ключи кэша.
 */
import type { ListQuery } from '../api/types';

export const LIST_PARAM = {
  page: 'page',
  pageSize: 'page_size',
  search: 'search',
  ordering: 'ordering',
} as const;

export const DEFAULT_PAGE_SIZE = 20;

const RESERVED = new Set<string>(Object.values(LIST_PARAM));

export interface ListQueryState {
  page: number;
  pageSize: number;
  search: string;
  ordering: string;
  /** Фильтры конкретного списка: `status`, `doc_type`, `zone`, `in_stock` и т.п. */
  filters: Record<string, string>;
}

export interface ListQueryOptions {
  /** Поля, которые считаются фильтрами этого списка (остальное игнорируется). */
  filters?: readonly string[];
  defaultOrdering?: string;
  defaultPageSize?: number;
}

function positiveInt(value: string | null, fallback: number): number {
  if (value === null) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Читает состояние списка из адреса. */
export function readListQuery(
  searchParams: URLSearchParams,
  options: ListQueryOptions = {},
): ListQueryState {
  const filters: Record<string, string> = {};
  for (const name of options.filters ?? []) {
    const value = searchParams.get(name);
    if (value !== null && value !== '') filters[name] = value;
  }

  return {
    page: positiveInt(searchParams.get(LIST_PARAM.page), 1),
    pageSize: positiveInt(
      searchParams.get(LIST_PARAM.pageSize),
      options.defaultPageSize ?? DEFAULT_PAGE_SIZE,
    ),
    search: searchParams.get(LIST_PARAM.search) ?? '',
    ordering: searchParams.get(LIST_PARAM.ordering) ?? options.defaultOrdering ?? '',
    filters,
  };
}

export interface ListQueryPatch {
  page?: number;
  pageSize?: number;
  search?: string;
  ordering?: string;
  filters?: Record<string, string | undefined>;
}

/** Применяет изменения к адресу, не теряя чужие параметры (например, `next`). */
export function applyListQueryPatch(
  searchParams: URLSearchParams,
  patch: ListQueryPatch,
  options: ListQueryOptions = {},
): URLSearchParams {
  const next = new URLSearchParams(searchParams);

  const setOrDelete = (name: string, value: string | number | undefined) => {
    if (value === undefined || value === '' || value === null) {
      next.delete(name);
      return;
    }
    next.set(name, String(value));
  };

  if (patch.page !== undefined) setOrDelete(LIST_PARAM.page, patch.page <= 1 ? undefined : patch.page);
  if (patch.pageSize !== undefined) {
    setOrDelete(
      LIST_PARAM.pageSize,
      patch.pageSize === (options.defaultPageSize ?? DEFAULT_PAGE_SIZE) ? undefined : patch.pageSize,
    );
  }
  if (patch.search !== undefined) setOrDelete(LIST_PARAM.search, patch.search);
  if (patch.ordering !== undefined) {
    setOrDelete(
      LIST_PARAM.ordering,
      patch.ordering === (options.defaultOrdering ?? '') ? undefined : patch.ordering,
    );
  }
  for (const [name, value] of Object.entries(patch.filters ?? {})) setOrDelete(name, value);

  return next;
}

/** Убирает пустые значения и фиксирует порядок ключей — ключ кэша получается стабильным. */
export function compactQuery(input: Record<string, string | number | boolean | undefined | null>) {
  const result: Record<string, string | number | boolean> = {};
  for (const key of Object.keys(input).sort()) {
    const value = input[key];
    if (value === undefined || value === null || value === '') continue;
    result[key] = value;
  }
  return result;
}

/** Преобразует состояние списка в параметры запроса к API. */
export function toApiQuery(state: ListQueryState): ListQuery {
  return compactQuery({
    page: state.page,
    page_size: state.pageSize,
    search: state.search,
    ordering: state.ordering,
    ...state.filters,
  });
}

/** Следующее значение сортировки по клику на заголовок столбца. */
export function nextOrdering(current: string, field: string): string {
  return current === field ? `-${field}` : field;
}

/** Текущее направление сортировки по столбцу: `asc`, `desc` или `none`. */
export function orderingDirection(current: string, field: string): 'asc' | 'desc' | 'none' {
  if (current === field) return 'asc';
  if (current === `-${field}`) return 'desc';
  return 'none';
}

/** Убирает из параметров всё, что не относится к списку (нужно для предзагрузки). */
export function listOnlyParams(
  searchParams: URLSearchParams,
  options: ListQueryOptions = {},
): URLSearchParams {
  const result = new URLSearchParams();
  const allowed = new Set([...RESERVED, ...(options.filters ?? [])]);
  for (const [key, value] of searchParams.entries()) {
    if (allowed.has(key)) result.set(key, value);
  }
  return result;
}
