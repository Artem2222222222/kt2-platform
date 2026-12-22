/**
 * История движения товара (Ф7, роль логиста и остальные).
 *
 * Каждое изменение остатка оставляет запись: причина, товар, ячейки «откуда» и
 * «куда», количество, документ и пользователь. Ссылку на этот экран с готовым
 * фильтром `document` даёт карточка документа.
 */
import type { LoaderFunctionArgs } from 'react-router';

import { listMovements, type MovementsQuery } from '../../api/endpoints';
import { useMovements } from '../../api/hooks/useWarehouse';
import { queryKeys } from '../../api/keys';
import { queryClient } from '../../api/queryClient';
import type { MovementKind, StockMovementDto } from '../../api/types';
import { DataTable, type Column } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchField } from '../../components/FilterBar';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/ListState';
import { Pagination } from '../../components/Pagination';
import { formatDateTime, formatQuantity, MOVEMENT_KIND_LABEL } from '../../lib/labels';
import { readListQuery, type ListQueryOptions, type ListQueryState } from '../../lib/listQuery';
import { useListQuery } from '../../lib/useListQuery';

export const MOVEMENT_LIST_OPTIONS: ListQueryOptions = {
  filters: ['kind', 'product_sku', 'document', 'cell'],
  defaultOrdering: '-created_at',
};

const KINDS: MovementKind[] = [
  'income',
  'outcome',
  'inventory',
  'cancel_income',
  'cancel_outcome',
];

function toIdOrUndefined(value: string | undefined): number | undefined {
  if (value === undefined || value.trim() === '') return undefined;
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export function buildMovementsQuery(state: ListQueryState): MovementsQuery {
  const kind = state.filters['kind'];
  return {
    page: state.page,
    page_size: state.pageSize,
    search: state.search === '' ? undefined : state.search,
    ordering: state.ordering === '' ? undefined : state.ordering,
    kind: KINDS.find((value) => value === kind),
    product_sku: state.filters['product_sku'] || undefined,
    document: toIdOrUndefined(state.filters['document']),
    cell: toIdOrUndefined(state.filters['cell']),
  };
}

export async function movementListLoader({ request }: LoaderFunctionArgs) {
  const state = readListQuery(new URL(request.url).searchParams, MOVEMENT_LIST_OPTIONS);
  const query = buildMovementsQuery(state);
  await queryClient.ensureQueryData({
    queryKey: queryKeys.movements.list(query),
    queryFn: () => listMovements(query),
  });
  return null;
}

const columns: Column<StockMovementDto>[] = [
  {
    key: 'created_at',
    title: 'Когда',
    sortField: 'created_at',
    render: (row) => formatDateTime(row.created_at),
  },
  { key: 'kind', title: 'Причина', sortField: 'kind', render: (row) => row.kind_display },
  {
    key: 'product',
    title: 'Товар',
    render: (row) => `${row.product_sku} · ${row.product_name}`,
  },
  {
    key: 'route',
    title: 'Откуда → куда',
    render: (row) => `${row.cell_from_code || '—'} → ${row.cell_to_code || '—'}`,
  },
  {
    key: 'quantity',
    title: 'Количество',
    sortField: 'quantity',
    render: (row) => formatQuantity(row.quantity),
  },
  {
    key: 'document',
    title: 'Документ',
    render: (row) => row.document_number || row.inventory_number || '—',
    hideOnNarrow: true,
  },
  {
    key: 'created_by',
    title: 'Кто',
    render: (row) => row.created_by_username ?? '—',
    hideOnNarrow: true,
  },
];

const KIND_FILTERS = [
  { value: '', label: 'Все причины' },
  ...KINDS.map((kind) => ({ value: kind, label: MOVEMENT_KIND_LABEL[kind] })),
];

export function MovementListPage() {
  const list = useListQuery(MOVEMENT_LIST_OPTIONS);
  const query = buildMovementsQuery(list.state);
  const { data, isPending, isError, error, refetch } = useMovements(query);

  return (
    <div className="page">
      <h1 className="page__title">История движения товара</h1>
      <p className="page__lead">
        История неизменяема: через API она доступна только на чтение. Каждая запись — след
        проведённого прихода, расхода, отмены или инвентаризации.
      </p>

      <FilterBar
        onReset={() => {
          list.setFilter('kind', undefined);
          list.setFilter('product_sku', undefined);
          list.setFilter('document', undefined);
          list.setFilter('cell', undefined);
          list.setSearchInput('');
        }}
      >
        <SearchField
          id="movements-search"
          label="Поиск"
          value={list.searchInput}
          placeholder="артикул, название, комментарий, номер документа"
          onChange={list.setSearchInput}
        />
        <FilterSelect
          id="movements-kind"
          label="Причина"
          value={list.state.filters['kind'] ?? ''}
          options={KIND_FILTERS}
          onChange={(value) => list.setFilter('kind', value)}
        />
        <div className="field">
          <label className="field__label" htmlFor="movements-document">
            Документ (id)
          </label>
          <input
            id="movements-document"
            className="input"
            inputMode="numeric"
            value={list.state.filters['document'] ?? ''}
            onChange={(event) => list.setFilter('document', event.target.value)}
          />
        </div>
      </FilterBar>

      {isPending ? <TableSkeleton columns={columns.length} /> : null}
      {isError ? <ErrorState error={error} onRetry={() => void refetch()} /> : null}

      {data && data.results.length === 0 ? (
        <EmptyState
          title="Движений по этому отбору нет"
          description="История появляется после проведения документов и инвентаризаций."
        />
      ) : null}

      {data && data.results.length > 0 ? (
        <>
          <DataTable
            caption="История движения товара"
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
