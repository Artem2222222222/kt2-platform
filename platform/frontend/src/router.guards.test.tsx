/**
 * Защита маршрутов в загрузчиках (Ф3): редирект на вход для анонима,
 * страница «Нет доступа» для чужой роли и рабочий свой раздел.
 *
 * Тест поднимает настоящее дерево маршрутов приложения в `createMemoryRouter`:
 * проверяется именно то, что попадёт в браузер, включая ленивую загрузку
 * разделов и предзагрузку данных в загрузчиках.
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import { queryClient } from './api/queryClient';
import { saveTokens } from './api/tokens';
import { ToastProvider } from './components/Toaster';
import { adminUser, logistUser, storekeeperUser } from './test/fixtures';
import { session } from './test/msw/handlers';
import { routes } from './router';

function renderApp(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  // Те же провайдеры, что и в main.tsx: без кэша запросов компоненты разделов
  // падают с «No QueryClient set», и проверка защиты маршрутов теряет смысл.
  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return router;
}

function signIn() {
  saveTokens({ access: 'access-storekeeper', refresh: 'refresh-storekeeper' });
}

describe('защита маршрутов', () => {
  it('без токенов перебрасывает на форму входа', async () => {
    queryClient.clear();
    const router = renderApp('/storekeeper/documents');

    expect(await screen.findByRole('heading', { name: 'Склад (WMS)' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    // Адрес запомнен: после входа пользователь вернётся туда, куда шёл.
    expect(router.state.location.search).toContain('next=%2Fstorekeeper%2Fdocuments');
  });

  it('пускает кладовщика в свой раздел и предзагружает список документов', async () => {
    signIn();
    session.user = storekeeperUser;
    renderApp('/storekeeper/documents');

    expect(await screen.findByRole('heading', { name: 'Документы' })).toBeInTheDocument();
    expect(await screen.findByText('IN-DEMO-0009')).toBeInTheDocument();
  });

  it('показывает «Нет доступа» кладовщику в разделе администратора', async () => {
    signIn();
    session.user = storekeeperUser;
    const router = renderApp('/administrator/employees');

    expect(await screen.findByRole('heading', { name: 'Нет доступа' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/forbidden');
    expect(screen.getByText(/Кладовщик/)).toBeInTheDocument();
  });

  it('показывает «Нет доступа» логисту в разделе кладовщика', async () => {
    signIn();
    session.user = logistUser;
    renderApp('/storekeeper/documents');

    expect(await screen.findByRole('heading', { name: 'Нет доступа' })).toBeInTheDocument();
  });

  it('администратор попадает в любой раздел', async () => {
    signIn();
    session.user = adminUser;
    renderApp('/administrator/employees');

    expect(await screen.findByRole('heading', { name: 'Сотрудники' })).toBeInTheDocument();
    expect(await screen.findByText('Иван Петров')).toBeInTheDocument();
  });

  it('неизвестный адрес отдаёт страницу «не найдено»', async () => {
    signIn();
    session.user = storekeeperUser;
    renderApp('/storekeeper/такого-раздела-нет');

    expect(await screen.findByRole('heading', { name: 'Страница не найдена' })).toBeInTheDocument();
  });
});
