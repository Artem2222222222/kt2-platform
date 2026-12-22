/**
 * Форма входа (Ф3, Ф5): проверка схемы, отказ сервера и сохранение токенов.
 */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, delay, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { readTokens } from '../api/tokens';
import { renderWithProviders } from '../test/renderWithProviders';
import { urls } from '../test/msw/handlers';
import { server } from '../test/msw/server';
import { LoginPage } from './LoginPage';

describe('LoginPage', () => {
  it('не отправляет пустую форму и подсказывает про поля', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, { initialEntries: ['/login'] });

    await user.click(screen.getByRole('button', { name: 'Войти' }));

    expect(await screen.findByText('Введите логин')).toBeInTheDocument();
    expect(screen.getByText('Введите пароль')).toBeInTheDocument();
    expect(readTokens()).toBeNull();
  });

  it('показывает отказ сервера на неверный пароль', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, { initialEntries: ['/login'] });

    await user.type(screen.getByLabelText(/Логин/), 'storekeeper');
    await user.type(screen.getByLabelText(/Пароль/), 'неверный');
    await user.click(screen.getByRole('button', { name: 'Войти' }));

    // Сообщение ищем по тексту: роль alert есть и у уведомления, поэтому
    // «findByRole('alert')» находит несколько элементов.
    expect(
      await screen.findByText('No active account found with the given credentials'),
    ).toBeInTheDocument();
    expect(readTokens()).toBeNull();
  });

  it('после успешного входа сохраняет пару токенов', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, { initialEntries: ['/login'] });

    await user.type(screen.getByLabelText(/Логин/), 'storekeeper');
    await user.type(screen.getByLabelText(/Пароль/), 'Sklad-2026!');
    await user.click(screen.getByRole('button', { name: 'Войти' }));

    await waitFor(() => {
      expect(readTokens()).toEqual({
        access: 'access-storekeeper',
        refresh: 'refresh-storekeeper',
      });
    });
  });

  it('во время входа кнопка заблокирована', async () => {
    const user = userEvent.setup();
    // Сервер отвечает с задержкой: иначе состояние «Входим…» успевает
    // закончиться до проверки.
    server.use(
      http.post(urls.token, async () => {
        await delay(200);
        return HttpResponse.json({ access: 'access-storekeeper', refresh: 'refresh-storekeeper' });
      }),
    );
    renderWithProviders(<LoginPage />, { initialEntries: ['/login'] });

    await user.type(screen.getByLabelText(/Логин/), 'storekeeper');
    await user.type(screen.getByLabelText(/Пароль/), 'Sklad-2026!');
    await user.click(screen.getByRole('button', { name: 'Войти' }));

    expect(await screen.findByRole('button', { name: 'Входим…' })).toBeDisabled();
  });
});
