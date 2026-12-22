/**
 * Хук состояния списка в адресе (Ф6).
 *
 * Возвращает разобранное состояние, поле поиска с задержкой и функции
 * обновления адреса. Любое изменение фильтра или сортировки сбрасывает
 * страницу на первую — иначе пользователь останется на несуществующей странице.
 *
 * `options` должен быть стабильным объектом (константой модуля): он входит
 * в зависимости эффектов.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';

import type { ListQuery } from '../api/types';
import { useDebouncedValue } from './useDebouncedValue';
import {
  applyListQueryPatch,
  nextOrdering,
  readListQuery,
  toApiQuery,
  type ListQueryOptions,
  type ListQueryPatch,
  type ListQueryState,
} from './listQuery';

export interface UseListQueryResult {
  state: ListQueryState;
  /** Параметры запроса к API — они же входят в ключ кэша. */
  query: ListQuery;
  /** Значение поля поиска (может опережать адрес на время задержки). */
  searchInput: string;
  setSearchInput: (value: string) => void;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  setFilter: (name: string, value: string | undefined) => void;
  toggleOrdering: (field: string) => void;
}

export function useListQuery(options: ListQueryOptions = {}, delayMs = 400): UseListQueryResult {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = useMemo(() => readListQuery(searchParams, options), [searchParams, options]);
  const query = useMemo(() => toApiQuery(state), [state]);

  const [searchInput, setSearchInput] = useState(state.search);
  const debouncedSearch = useDebouncedValue(searchInput, delayMs);
  const pushedSearch = useRef(state.search);

  // Адрес изменился не нашим вводом (кнопка «назад», ссылка) — подстраиваем поле.
  useEffect(() => {
    if (state.search !== pushedSearch.current) {
      pushedSearch.current = state.search;
      setSearchInput(state.search);
    }
  }, [state.search]);

  // Ввод устоялся — переносим его в адрес и возвращаемся на первую страницу.
  useEffect(() => {
    if (debouncedSearch === state.search) return;
    pushedSearch.current = debouncedSearch;
    setSearchParams(applyListQueryPatch(searchParams, { search: debouncedSearch, page: 1 }, options), {
      replace: true,
    });
  }, [debouncedSearch, state.search, searchParams, setSearchParams, options]);

  const patch = useCallback(
    (values: ListQueryPatch) => {
      setSearchParams(applyListQueryPatch(searchParams, values, options));
    },
    [searchParams, setSearchParams, options],
  );

  const setPage = useCallback((page: number) => patch({ page }), [patch]);
  const setPageSize = useCallback((pageSize: number) => patch({ pageSize, page: 1 }), [patch]);
  const setFilter = useCallback(
    (name: string, value: string | undefined) => patch({ filters: { [name]: value }, page: 1 }),
    [patch],
  );
  const toggleOrdering = useCallback(
    (field: string) => patch({ ordering: nextOrdering(state.ordering, field), page: 1 }),
    [patch, state.ordering],
  );

  return {
    state,
    query,
    searchInput,
    setSearchInput,
    setPage,
    setPageSize,
    setFilter,
    toggleOrdering,
  };
}
