/**
 * Постраничный вывод: сводка, границы и выбор размера страницы.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Pagination } from './Pagination';

describe('Pagination', () => {
  it('показывает диапазон записей и блокирует «Назад» на первой странице', () => {
    render(<Pagination count={45} page={1} pageSize={20} onPage={() => undefined} />);

    expect(screen.getByText('Записи 1–20 из 45')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Назад' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Вперёд' })).toBeEnabled();
    expect(screen.getByText('Страница 1 из 3')).toBeInTheDocument();
  });

  it('сообщает номер страницы наверх по кнопке «Вперёд»', async () => {
    const user = userEvent.setup();
    const onPage = vi.fn();

    render(<Pagination count={45} page={2} pageSize={20} onPage={onPage} />);

    await user.click(screen.getByRole('button', { name: 'Вперёд' }));
    expect(onPage).toHaveBeenCalledWith(3);
  });

  it('при пустом списке пишет «Ничего не найдено» и блокирует обе кнопки', () => {
    render(<Pagination count={0} page={1} pageSize={20} onPage={() => undefined} />);

    expect(screen.getByText('Ничего не найдено')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Назад' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Вперёд' })).toBeDisabled();
  });

  it('меняет размер страницы через выпадающий список', async () => {
    const user = userEvent.setup();
    const onPageSize = vi.fn();

    render(
      <Pagination count={45} page={3} pageSize={20} onPage={() => undefined} onPageSize={onPageSize} />,
    );

    await user.selectOptions(screen.getByLabelText('Строк на странице'), '50');
    expect(onPageSize).toHaveBeenCalledWith(50);
  });
});
