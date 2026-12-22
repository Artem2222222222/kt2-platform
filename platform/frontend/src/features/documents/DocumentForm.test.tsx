/**
 * Форма черновика документа (Ф5): схема, серверные ошибки по полям и
 * блокировка повторной отправки.
 */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '../../api/errors';
import { renderWithProviders } from '../../test/renderWithProviders';
import { cell, product, secondCell, secondProduct } from '../../test/fixtures';
import { DocumentForm } from './DocumentForm';

const products = [product, secondProduct];
const cells = [cell, secondCell];

describe('DocumentForm', () => {
  it('не отправляет пустую форму и объясняет, что не так', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    renderWithProviders(<DocumentForm products={products} cells={cells} onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: 'Сохранить черновик' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(await screen.findByText('Выберите товар')).toBeInTheDocument();
  });

  it('собирает строки и отдаёт тело запроса наверх', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    renderWithProviders(<DocumentForm products={products} cells={cells} onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText(/Товар, строка 1/), '2');
    await user.clear(screen.getByLabelText(/Количество, строка 1/));
    await user.type(screen.getByLabelText(/Количество, строка 1/), '3');
    await user.click(screen.getByRole('button', { name: 'Сохранить черновик' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({
      doc_type: 'income',
      number: '',
      comment: '',
      lines: [{ product: 2, cell: null, quantity: 3 }],
    });
  });

  it('добавляет и убирает строки', async () => {
    const user = userEvent.setup();

    renderWithProviders(<DocumentForm products={products} cells={cells} onSubmit={vi.fn()} />);

    expect(screen.getByLabelText(/Товар, строка 1/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Товар, строка 2/)).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Добавить строку' }));
    expect(screen.getByLabelText(/Товар, строка 2/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Убрать строку 2' }));
    expect(screen.queryByLabelText(/Товар, строка 2/)).toBeNull();
  });

  it('раскладывает ошибку 400 DRF по конкретной строке', async () => {
    const user = userEvent.setup();
    const onSubmit = vi
      .fn()
      .mockRejectedValue(
        new ApiError(400, 'Ошибка', { 'lines.0.quantity': ['Недостаточно товара в ячейке.'] }),
      );

    renderWithProviders(<DocumentForm products={products} cells={cells} onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText(/Товар, строка 1/), '1');
    await user.click(screen.getByRole('button', { name: 'Сохранить черновик' }));

    expect(await screen.findByText('Недостаточно товара в ячейке.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Количество, строка 1/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('блокирует кнопку, пока запрос выполняется — двойной отправки нет', async () => {
    const user = userEvent.setup();
    let resolveSubmit: (() => void) | undefined;
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSubmit = resolve;
        }),
    );

    renderWithProviders(<DocumentForm products={products} cells={cells} onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText(/Товар, строка 1/), '1');
    await user.click(screen.getByRole('button', { name: 'Сохранить черновик' }));

    const pending = await screen.findByRole('button', { name: 'Сохраняем…' });
    expect(pending).toBeDisabled();

    await user.click(pending);
    expect(onSubmit).toHaveBeenCalledTimes(1);

    resolveSubmit?.();
  });
});
