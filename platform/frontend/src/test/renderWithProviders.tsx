/**
 * Отрисовка компонента с теми же провайдерами, что и в приложении:
 * кэш TanStack Query, уведомления, сессия и префикс раздела.
 *
 * Кэш создаётся свой на каждый тест (`createQueryClient`), поэтому тесты
 * не влияют друг на друга. Если компоненту нужен маршрутизатор (ссылки,
 * `useSearchParams`), передайте `initialEntries`.
 */
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';

import { createQueryClient } from '../api/queryClient';
import type { UserDto } from '../api/types';
import { RolePathProvider, SessionProvider } from '../auth/session';
import { ToastProvider } from '../components/Toaster';
import { storekeeperUser } from './fixtures';

export interface RenderOptions {
  user?: UserDto;
  basePath?: string;
  /** Заданные адреса: включают MemoryRouter — нужен для ссылок и query-строки. */
  initialEntries?: string[];
  client?: QueryClient;
}

export interface RenderResultWithClient extends RenderResult {
  client: QueryClient;
}

export function renderWithProviders(
  ui: ReactElement,
  options: RenderOptions = {},
): RenderResultWithClient {
  const client = options.client ?? createQueryClient();
  const user = options.user ?? storekeeperUser;
  const basePath = options.basePath ?? '/storekeeper';

  const tree = (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <SessionProvider user={user}>
          <RolePathProvider basePath={basePath}>{ui}</RolePathProvider>
        </SessionProvider>
      </ToastProvider>
    </QueryClientProvider>
  );

  const result = options.initialEntries
    ? render(<MemoryRouter initialEntries={options.initialEntries}>{tree}</MemoryRouter>)
    : render(tree);

  return { ...result, client };
}
