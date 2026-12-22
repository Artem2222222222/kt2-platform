/**
 * Хуки склада: списки загружаются, ошибка сервера видна и повторяется (Ф6).
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { createQueryClient } from '../queryClient';
import { useStockItems, useWarehouseStats } from './useWarehouse';
import { urls } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';

function wrapperFactory() {
  const client = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

describe('useWarehouseStats', () => {
  it('возвращает сводку по складу', async () => {
    const { wrapper } = wrapperFactory();

    const { result } = renderHook(() => useWarehouseStats(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.products).toBe(8);
    expect(result.current.data?.documents_draft).toBe(3);
  });
});

describe('useStockItems', () => {
  it('загружает остатки с ключом запроса из параметров', async () => {
    const { wrapper } = wrapperFactory();

    const { result } = renderHook(() => useStockItems({ product: 1, in_stock: true }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.results[0]?.cell_code).toBe('A-01-01');
    expect(result.current.data?.results[0]?.quantity).toBe(23);
  });

  it('показывает ошибку сервера и повторяет запрос по требованию', async () => {
    const { wrapper } = wrapperFactory();
    let calls = 0;
    let failing = true;

    server.use(
      http.get(urls.stock, () => {
        calls += 1;
        // Пока «сервер сломан», отвечаем ошибкой на все попытки: React Query
        // повторяет запрос сам, и одиночная ошибка до теста не доходит.
        if (failing) {
          return HttpResponse.json({ detail: 'Сервер не справился.' }, { status: 500 });
        }
        return HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [],
        });
      }),
    );

    const { result } = renderHook(() => useStockItems({}), { wrapper });

    // Политика кэша повторяет 5xx дважды, поэтому ошибка видна не сразу.
    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 8000 });
    expect(result.current.error).toMatchObject({ status: 500 });

    // Сервер починили: повторный запрос по кнопке должен пройти.
    failing = false;
    await result.current.refetch();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(calls).toBeGreaterThan(1);
  });
});
