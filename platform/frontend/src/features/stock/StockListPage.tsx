/**
 * Остатки по ячейкам (Ф6, Ф7).
 *
 * Только чтение: остатки меняются исключительно проведением документов и
 * завершением инвентаризации. Фильтры «зона», «только непустые» и границы
 * количества живут в адресе.
 */
import type { LoaderFunctionArgs } from 'react-router';

import { listStock, type StockQuery } from '../../api/endpoints';
import { useStockItems } from '../../api/hooks/useWarehouse';
import { queryKeys } from '../../api/keys';
import { queryClient } from '../../api/queryClient';
import type { StockItemDto } from '../../api/types';
import { DataTable, type Column } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchField } from '../../components/FilterBar';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/ListState';
import { Pagination } from '../../components/Pagination';
import { formatDateTime, formatQuantity } from '../../lib/labels';
import { readListQuery, type ListQueryOptions, type ListQueryState } from '../../lib/listQuery';
import { useListQuery } from '../../lib/useListQuery';

export const STOCK_LIST_OPTIONS: ListQueryOptions = {
  filters: ['zone', 'in_stock', 'quantity_min', 'quantity_max'],
  defaultOrdering: 'product__sku',
};

function toNumberOrUndefined(value: string | undefined): number | undefined {
  if (value === undefined || value.trim() === '') return undefined;
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function buildStockQuery(state: ListQueryState): StockQuery {
  const inStock = state.filters['in_stock'];
  return {
    page: state.page,
    page_size: state.pageSize,
    search: state.search === '' ? undefined : state.search,
    ordering: state.ordering === '' ? undefined : state.ordering,
    zone: state.filters['zone'] || undefined,
    quantity_min: toNumberOrUndefined(state.filters['quantity_min']),
    quantity_max: toNumberOrUndefined(state.filters['quantity_max']),
    in_stock: inStock === 'true' ? true : undefined,
  };
}

export async function stockListLoader({ request }: LoaderFunctionArgs) {
  const state = readListQuery(new URL(request.url).searchParams, STOCK_LIST_OPTIONS);
  const query = buildStockQuery(state);
  await queryClient.ensureQueryData({
    queryKey: queryKeys.stock.list(query),
    queryFn: () => listStock(query),
  });
  return null;
}

const columns: Column<StockItemDto>[] = [
  { key: 'product_sku', title: 'Артикул', sortField: 'product__sku', render: (row) => row.product_sku },
  { key: 'product_name', title: 'Товар', render: (row) => row.product_name },
  { key: 'cell_code', title: 'Ячейка', sortField: 'cell__code', render: (row) => row.cell_code },
  { key: 'cell_zone', title: 'Зона', render: (row) => row.cell_zone, hideOnNarrow: true },
  {
    key: 'quantity',
    title: 'Остаток',
    sortField: 'quantity',
    render: (row) => `${formatQuantity(row.quantity)} ${row.product_unit}`,
  },
  {
    key: 'updated_at',
    title: 'Изменён',
    sortField: 'updated_at',
    render: (row) => formatDateTime(row.updated_at),
    hideOnNarrow: true,
  },
];

const IN_STOCK_FILTERS = [
  { value: '', label: 'Все позиции' },
  { value: 'true', label: 'Только непустые' },
];

export function StockListPage() {
  const list = useListQuery(STOCK_LIST_OPTIONS);
  const query = buildStockQuery(list.state);
  const { data, isPending, isError, error, refetch } = useStockItems(query);

  return (
    <div className="page">
      <h1 className="page__title">Остатки</h1>
      <p className="page__lead">
        Меняются только проведением документов и завершением инвентаризации — вручную остаток
        не поправить.
      </p>

      <FilterBar
        onReset={() => {
          list.setFilter('zone', undefined);
          list.setFilter('in_stock', undefined);
          list.setFilter('quantity_min', undefined);
          list.setFilter('quantity_max', undefined);
          list.setSearchInput('');
        }}
      >
        <SearchField
          id="stock-search"
          label="Поиск"
          value={list.searchInput}
          placeholder="артикул, название, ячейка"
          onChange={list.setSearchInput}
        />
        <FilterSelect
          id="stock-zone"
          label="Зона"
          value={list.state.filters['zone'] ?? ''}
          options={[
            { value: '', label: 'Все зоны' },
            { value: 'A', label: 'Зона A' },
            { value: 'B', label: 'Зона B' },
            { value: 'C', label: 'Зона C' },
          ]}
          onChange={(value) => list.setFilter('zone', value)}
        />
        <FilterSelect
          id="stock-in-stock"
          label="Наличие"
          value={list.state.filters['in_stock'] ?? ''}
          options={IN_STOCK_FILTERS}
          onChange={(value) => list.setFilter('in_stock', value)}
        />
        <div className="field">
          <label className="field__label" htmlFor="stock-quantity-min">
            Остаток от
          </label>
          <input
            id="stock-quantity-min"
            className="input"
            inputMode="decimal"
            value={list.state.filters['quantity_min'] ?? ''}
            onChange={(event) => list.setFilter('quantity_min', event.target.value)}
          />
        </div>
      </FilterBar>

      {isPending ? <TableSkeleton columns={columns.length} /> : null}
      {isError ? <ErrorState error={error} onRetry={() => void refetch()} /> : null}

      {data && data.results.length === 0 ? (
        <EmptyState
          title="Остатков по этому отбору нет"
          description="Попробуйте убрать фильтры или проверьте, проведены ли документы прихода."
        />
      ) : null}

      {data && data.results.length > 0 ? (
        <>
          <DataTable
            caption="Остатки товара по ячейкам"
            columns={columns}
            rows={data.results}
            rowKey={(row) => row.id}
            ordering={list.state.ordering}
            onToggleOrdering={list.toggleOrdering}
          />
          <Pagination
            count={data.count}
            page={list.state.page}
            pageSize={list.state.pageSize}
            onPage={list.setPage}
            onPageSize={list.setPageSize}
          />
        </>
      ) : null}
    </div>
  );
}
