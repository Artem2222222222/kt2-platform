/**
 * Постраничный вывод: страница и размер страницы тоже живут в адресе (Ф6).
 *
 * Компонент управляемый: он не помнит состояние сам, а сообщает наверх, что
 * пользователь выбрал. Так адрес остаётся единственным источником правды,
 * и ссылкой на конкретную страницу списка можно поделиться.
 */
import { DEFAULT_PAGE_SIZE } from '../lib/listQuery';

export interface PaginationProps {
  count: number;
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize?: (pageSize: number) => void;
}

const PAGE_SIZES = [DEFAULT_PAGE_SIZE, 50, 100];

export function Pagination({ count, page, pageSize, onPage, onPageSize }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  const currentPage = Math.min(page, totalPages);
  const first = count === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const last = Math.min(currentPage * pageSize, count);
  const pageSizeId = 'pagination-page-size';

  return (
    <nav className="pagination" aria-label="Постраничная навигация">
      <p className="pagination__summary">
        {count === 0 ? 'Ничего не найдено' : `Записи ${first}–${last} из ${count}`}
      </p>

      <div className="pagination__controls">
        <button
          type="button"
          className="button button--ghost"
          onClick={() => onPage(currentPage - 1)}
          disabled={currentPage <= 1}
        >
          Назад
        </button>
        <span className="pagination__page">
          Страница {currentPage} из {totalPages}
        </span>
        <button
          type="button"
          className="button button--ghost"
          onClick={() => onPage(currentPage + 1)}
          disabled={currentPage >= totalPages}
        >
          Вперёд
        </button>

        {onPageSize ? (
          <span className="pagination__size">
            <label htmlFor={pageSizeId}>Строк на странице</label>
            <select
              id={pageSizeId}
              className="input input--compact"
              value={pageSize}
              onChange={(event) => onPageSize(Number(event.target.value))}
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </span>
        ) : null}
      </div>
    </nav>
  );
}
