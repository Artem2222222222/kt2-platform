/**
 * Три состояния списка (Ф6): загрузка, пусто, ошибка с повтором.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '../api/errors';
import { EmptyState, ErrorState, TableSkeleton } from './ListState';

describe('TableSkeleton', () => {
  it('показывает заготовку таблицы и сообщает о загрузке', () => {
    render(<TableSkeleton rows={2} columns={3} label="Загрузка документов" />);

    const status = screen.getByText('Загрузка документов');
    expect(status).toBeInTheDocument();
    expect(status.closest('[aria-busy="true"]')).not.toBeNull();
  });
});

describe('EmptyState', () => {
  it('объясняет пустоту и показывает действие', () => {
    render(<EmptyState title="Документов нет" description="Измените фильтры" />);

    expect(screen.getByText('Документов нет')).toBeInTheDocument();
    expect(screen.getByText('Измените фильтры')).toBeInTheDocument();
  });
});

describe('ErrorState', () => {
  it('показывает текст ошибки сервера и вызывает повтор по кнопке', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <ErrorState
        error={new ApiError(400, 'Товара не хватает на складе.')}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Товара не хватает на складе.');

    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('без обработчика повтора не рисует кнопку', () => {
    render(<ErrorState error={new ApiError(500, 'Сервер упал.')} />);

    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('Сервер упал.');
  });
});
