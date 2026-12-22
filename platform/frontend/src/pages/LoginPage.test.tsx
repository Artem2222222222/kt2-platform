/**
 * Форма входа (Ф3, Ф5): проверка схемы, отказ сервера и сохранение токенов.
 */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { readTokens } from '../api/tokens';
import { renderWithProviders } from '../test/renderWithProviders';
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

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No active account found with the given credentials',
    );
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
    renderWithProviders(<LoginPage />, { initialEntries: ['/login'] });

    await user.type(screen.getByLabelText(/Логин/), 'storekeeper');
    await user.type(screen.getByLabelText(/Пароль/), 'Sklad-2026!');
    await user.click(screen.getByRole('button', { name: 'Войти' }));

    expect(await screen.findByRole('button', { name: 'Входим…' })).toBeDisabled();
  });
});
