/**
 * Таблица списка: сортировка по клику на заголовок и мобильный вид.
 *
 * Сортировка не хранится в компоненте — она уходит в адрес через `ordering`
 * (Ф6), а сервер сортирует данные. Заголовки сортируемых столбцов — настоящие
 * кнопки, поэтому работают с клавиатуры; `aria-sort` сообщает направление
 * экранному диктору.
 *
 * На узком экране (360 px) CSS превращает строки в карточки, а подпись столбца
 * берётся из `data-label` — заголовок таблицы при этом скрыт визуально.
 */
import type { ReactNode } from 'react';

import { cx } from '../lib/cx';
import { orderingDirection } from '../lib/listQuery';

export interface Column<T> {
  key: string;
  title: string;
  /** Поле сортировки API: если задано, заголовок становится кнопкой. */
  sortField?: string;
  render: (row: T) => ReactNode;
  className?: string;
  /** Скрыть столбец на узком экране. */
  hideOnNarrow?: boolean;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  caption: string;
  ordering?: string;
  onToggleOrdering?: (field: string) => void;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  caption,
  ordering = '',
  onToggleOrdering,
}: DataTableProps<T>) {
  return (
    <div className="table-wrap">
      <table className="table">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => {
              const direction = column.sortField ? orderingDirection(ordering, column.sortField) : 'none';
              return (
                <th
                  key={column.key}
                  scope="col"
                  className={cx(column.className, column.hideOnNarrow && 'table__cell--narrow-hidden')}
                  aria-sort={
                    direction === 'asc'
                      ? 'ascending'
                      : direction === 'desc'
                        ? 'descending'
                        : column.sortField
                          ? 'none'
                          : undefined
                  }
                >
                  {column.sortField && onToggleOrdering ? (
                    <button
                      type="button"
                      className="table__sort"
                      onClick={() => onToggleOrdering(column.sortField as string)}
                    >
                      {column.title}
                      <span aria-hidden="true" className="table__sort-icon">
                        {direction === 'asc' ? '▲' : direction === 'desc' ? '▼' : '↕'}
                      </span>
                    </button>
                  ) : (
                    column.title
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) => (
                <td
                  key={column.key}
                  data-label={column.title}
                  className={cx(column.className, column.hideOnNarrow && 'table__cell--narrow-hidden')}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
