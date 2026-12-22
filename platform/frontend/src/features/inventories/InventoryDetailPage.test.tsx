/**
 * Карточка инвентаризации: ввод фактических количеств, завершение с документом
 * расхождений и права ролей на отмену.
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import { createQueryClient } from '../../api/queryClient';
import { adminUser, logistUser, storekeeperUser } from '../../test/fixtures';
import { RolePathProvider, SessionProvider } from '../../auth/session';
import { ToastProvider } from '../../components/Toaster';
import { InventoryDetailPage } from './InventoryDetailPage';
import type { UserDto } from '../../api/types';

function renderInventory(user: UserDto) {
  const router = createMemoryRouter(
    [{ path: '/inventories/:id', element: <InventoryDetailPage /> }],
    { initialEntries: ['/inventories/5'] },
  );

  const client = createQueryClient();
  const providers = (children: ReactNode) => (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <SessionProvider user={user}>
          <RolePathProvider basePath="/storekeeper">{children}</RolePathProvider>
        </SessionProvider>
      </ToastProvider>
    </QueryClientProvider>
  );

  render(providers(<RouterProvider router={router} />));
  return router;
}

describe('InventoryDetailPage', () => {
  it('показывает позиции с учётным количеством и полем факта', async () => {
    renderInventory(storekeeperUser);

    expect(await screen.findByRole('heading', { name: 'INV-2026-0001' })).toBeInTheDocument();
    expect(await screen.findByText(/SKU-1001/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Фактическое количество/)).toHaveValue('23');
  });

  it('завершает инвентаризацию и показывает документ расхождений', async () => {
    const user = userEvent.setup();
    renderInventory(storekeeperUser);

    const actual = await screen.findByLabelText(/Фактическое количество/);
    await user.clear(actual);
    await user.type(actual, '20');

    expect(screen.getByText('-3')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Завершить и скорректировать остатки' }),
    );

    expect(
      await screen.findByText(/документ расхождений: ADJ-2026-0077/),
    ).toBeInTheDocument();
  });

  it('не даёт кладовщику отменить инвентаризацию', async () => {
    renderInventory(storekeeperUser);

    await screen.findByRole('heading', { name: 'INV-2026-0001' });
    expect(screen.queryByRole('button', { name: 'Отменить инвентаризацию' })).toBeNull();
  });

  it('логисту показывает кнопку отмены и не даёт вводить факт', async () => {
    renderInventory(logistUser);

    expect(
      await screen.findByRole('button', { name: 'Отменить инвентаризацию' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Ввести фактические количества может кладовщик/)).toBeInTheDocument();
  });

  it('администратор может и считать, и отменять', async () => {
    renderInventory(adminUser);

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Отменить инвентаризацию' })).toBeInTheDocument(),
    );
    expect(screen.getByLabelText(/Фактическое количество/)).toBeInTheDocument();
  });
});
