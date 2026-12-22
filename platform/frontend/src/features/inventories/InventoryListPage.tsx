/**
 * Список инвентаризаций (Ф6, Ф7).
 *
 * Кладовщик видит свои, логист и администратор — все. Здесь же создаётся новая
 * инвентаризация: форма на React Hook Form + Zod, повторная отправка блокируется.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, type LoaderFunctionArgs } from 'react-router';

import { listInventories, type InventoriesQuery } from '../../api/endpoints';
import { useCreateInventory, useInventories } from '../../api/hooks/useInventories';
import { queryKeys } from '../../api/keys';
import { queryClient } from '../../api/queryClient';
import { ROLE, hasAnyRole } from '../../api/roles';
import type { InventoryDto, InventoryStatus } from '../../api/types';
import { useRoleLink, useSessionUser } from '../../auth/session';
import { DataTable, type Column } from '../../components/DataTable';
import { TextField } from '../../components/Field';
import { FilterBar, FilterSelect, SearchField } from '../../components/FilterBar';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/ListState';
import { Pagination } from '../../components/Pagination';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../components/Toaster';
import { applyServerErrors } from '../../lib/formErrors';
import { formatDateTime, INVENTORY_STATUS_LABEL, INVENTORY_STATUS_TONE } from '../../lib/labels';
import { readListQuery, type ListQueryOptions, type ListQueryState } from '../../lib/listQuery';
import { useListQuery } from '../../lib/useListQuery';
import {
  emptyInventoryCreateForm,
  inventoryCreateSchema,
  toInventoryPayload,
  type InventoryCreateValues,
} from './schemas';

export const INVENTORY_LIST_OPTIONS: ListQueryOptions = {
  filters: ['status'],
  defaultOrdering: '-created_at',
};

const STATUSES: InventoryStatus[] = ['draft', 'in_progress', 'completed', 'cancelled'];

export function buildInventoriesQuery(state: ListQueryState): InventoriesQuery {
  const status = state.filters['status'];
  return {
    page: state.page,
    page_size: state.pageSize,
    search: state.search === '' ? undefined : state.search,
    ordering: state.ordering === '' ? undefined : state.ordering,
    status: STATUSES.find((value) => value === status),
  };
}

export async function inventoryListLoader({ request }: LoaderFunctionArgs) {
  const state = readListQuery(new URL(request.url).searchParams, INVENTORY_LIST_OPTIONS);
  const query = buildInventoriesQuery(state);
  await queryClient.ensureQueryData({
    queryKey: queryKeys.inventories.list(query),
    queryFn: () => listInventories(query),
  });
  return null;
}

const STATUS_FILTERS = [
  { value: '', label: 'Все статусы' },
  ...STATUSES.map((status) => ({ value: status, label: INVENTORY_STATUS_LABEL[status] })),
];

export function InventoryListPage() {
  const user = useSessionUser();
  const roleLink = useRoleLink('');
  const toast = useToast();
  const list = useListQuery(INVENTORY_LIST_OPTIONS);
  const query = buildInventoriesQuery(list.state);
  const { data, isPending, isError, error, refetch } = useInventories(query);
  const createInventory = useCreateInventory();

  const canCreate = hasAnyRole(user, [ROLE.storekeeper, ROLE.admin]);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<InventoryCreateValues>({
    resolver: zodResolver(inventoryCreateSchema),
    defaultValues: emptyInventoryCreateForm(),
  });

  const submit = handleSubmit(async (values) => {
    try {
      await createInventory.mutateAsync(toInventoryPayload(values));
      toast.push('Инвентаризация создана. Начните подсчёт из карточки.', 'success');
      reset(emptyInventoryCreateForm());
    } catch (createError) {
      applyServerErrors(createError, setError, {
        accepts: (path) => path === 'number' || path === 'comment' || path === 'cells',
      });
    }
  });

  const columns: Column<InventoryDto>[] = [
    {
      key: 'number',
      title: 'Номер',
      sortField: 'number',
      render: (inventory) => (
        <Link className="table__link" to={`${roleLink}/inventories/${inventory.id}`}>
          {inventory.number}
        </Link>
      ),
    },
    {
      key: 'status',
      title: 'Статус',
      sortField: 'status',
      render: (inventory) => {
        const status: InventoryStatus = inventory.status ?? 'draft';
        return (
          <StatusBadge label={INVENTORY_STATUS_LABEL[status]} tone={INVENTORY_STATUS_TONE[status]} />
        );
      },
    },
    { key: 'author', title: 'Автор', render: (inventory) => inventory.author_username },
    {
      key: 'cells_count',
      title: 'Ячеек',
      render: (inventory) => (inventory.cells_count === 0 ? 'весь склад' : inventory.cells_count),
      hideOnNarrow: true,
    },
    {
      key: 'lines',
      title: 'Позиций',
      render: (inventory) => inventory.lines.length,
    },
    {
      key: 'created_at',
      title: 'Создана',
      sortField: 'created_at',
      render: (inventory) => formatDateTime(inventory.created_at),
      hideOnNarrow: true,
    },
    {
      key: 'completed_at',
      title: 'Завершена',
      sortField: 'completed_at',
      render: (inventory) => formatDateTime(inventory.completed_at),
      hideOnNarrow: true,
    },
  ];

  return (
    <div className="page">
      <h1 className="page__title">Инвентаризация</h1>
      <p className="page__lead">
        Подсчёт факта по ячейкам: после завершения остатки корректируются, а по расхождениям
        создаётся проведённый документ.
      </p>

      <FilterBar
        onReset={() => {
          list.setFilter('status', undefined);
          list.setSearchInput('');
        }}
      >
        <SearchField
          id="inventories-search"
          label="Поиск"
          value={list.searchInput}
          placeholder="номер или комментарий"
          onChange={list.setSearchInput}
        />
        <FilterSelect
          id="inventories-status"
          label="Статус"
          value={list.state.filters['status'] ?? ''}
          options={STATUS_FILTERS}
          onChange={(value) => list.setFilter('status', value)}
        />
      </FilterBar>

      {canCreate ? (
        <details className="panel">
          <summary className="panel__summary">Создать инвентаризацию</summary>
          <form className="form form--inline" onSubmit={submit} noValidate>
            <div className="form__grid">
              <TextField
                id="inventory-number"
                label="Номер"
                hint="Пусто — сервер присвоит номер сам"
                error={errors.number?.message}
                {...register('number')}
              />
              <TextField
                id="inventory-comment"
                label="Комментарий"
                error={errors.comment?.message}
                {...register('comment')}
              />
            </div>

            {errors.root ? (
              <p className="form__error" role="alert">
                {errors.root.message}
              </p>
            ) : null}

            <div className="form__actions">
              <button type="submit" className="button button--primary" disabled={createInventory.isPending}>
                {createInventory.isPending ? 'Создаём…' : 'Создать'}
              </button>
            </div>
          </form>
        </details>
      ) : null}

      {isPending ? <TableSkeleton columns={columns.length} /> : null}
      {isError ? <ErrorState error={error} onRetry={() => void refetch()} /> : null}

      {data && data.results.length === 0 ? (
        <EmptyState title="Инвентаризаций по этому отбору нет" />
      ) : null}

      {data && data.results.length > 0 ? (
        <>
          <DataTable
            caption="Список инвентаризаций"
            columns={columns}
            rows={data.results}
            rowKey={(inventory) => inventory.id}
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
