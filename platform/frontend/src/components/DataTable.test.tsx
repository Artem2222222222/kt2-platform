/**
 * Таблица списка: отрисовка строк, сортировка и мобильные подписи столбцов.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { DataTable, type Column } from './DataTable';

interface Row {
  id: number;
  sku: string;
  quantity: number;
}

const rows: Row[] = [
  { id: 1, sku: 'SKU-1001', quantity: 23 },
  { id: 2, sku: 'SKU-1002', quantity: 4 },
];

const columns: Column<Row>[] = [
  { key: 'sku', title: 'Артикул', sortField: 'sku', render: (row) => row.sku },
  { key: 'quantity', title: 'Остаток', sortField: 'quantity', render: (row) => String(row.quantity) },
];

describe('DataTable', () => {
  it('рисует строки и подписи столбцов для мобильного вида', () => {
    render(
      <DataTable caption="Товары" columns={columns} rows={rows} rowKey={(row) => row.id} />,
    );

    expect(screen.getByRole('table', { name: 'Товары' })).toBeInTheDocument();
    expect(screen.getByText('SKU-1001')).toBeInTheDocument();
    expect(screen.getByText('SKU-1002')).toBeInTheDocument();
    // data-label используется CSS: на узком экране строка становится карточкой.
    expect(screen.getByText('SKU-1001').closest('td')).toHaveAttribute('data-label', 'Артикул');
  });

  it('клик по заголовку сообщает поле сортировки наверх', async () => {
    const user = userEvent.setup();
    const onToggleOrdering = vi.fn();

    render(
      <DataTable
        caption="Товары"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        ordering="sku"
        onToggleOrdering={onToggleOrdering}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Артикул/ }));

    expect(onToggleOrdering).toHaveBeenCalledWith('sku');
    expect(screen.getByRole('columnheader', { name: /Артикул/ })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
  });

  it('сообщает направление сортировки для убывания', () => {
    render(
      <DataTable
        caption="Товары"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        ordering="-quantity"
        onToggleOrdering={() => undefined}
      />,
    );

    expect(screen.getByRole('columnheader', { name: /Остаток/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
  });
});
