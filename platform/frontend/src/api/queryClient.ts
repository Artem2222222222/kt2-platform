/**
 * Настройки кэша TanStack Query.
 *
 * `staleTime` намеренно не нулевой: загрузчики маршрутов (Ф4) кладут данные в
 * кэш до отрисовки страницы, и компонент не должен тут же запрашивать их
 * повторно. Ошибки 4xx не повторяются — повтор запроса с теми же правами
 * бессмысленен, а 5xx повторяются дважды.
 */
import { QueryClient } from '@tanstack/react-query';

import { ApiError } from './errors';

export const DEFAULT_STALE_TIME = 30_000;

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: DEFAULT_STALE_TIME,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
          return failureCount < 2;
        },
      },
      mutations: {
        retry: false,
      },
    },
  });
}

/** Клиент для загрузчиков маршрутов: они работают вне React-дерева. */
export const queryClient = createQueryClient();
