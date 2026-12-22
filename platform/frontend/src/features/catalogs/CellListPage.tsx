/**
 * Справочник ячеек хранения (Ф7).
 *
 * Логика та же, что у товаров: список с фильтрами в адресе и форма создания и
 * правки на React Hook Form + Zod.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { LoaderFunctionArgs } from 'react-router';

import { listCells, type CellsQuery } from '../../api/endpoints';
import { useCells, useCreateCell, useUpdateCell } from '../../api/hooks/useWarehouse';
import { queryKeys } from '../../api/keys';
import { queryClient } from '../../api/queryClient';
import type { WarehouseCellDto } from '../../api/types';
import { DataTable, type Column } from '../../components/DataTable';
import { TextField } from '../../components/Field';
import { FilterBar, FilterSelect, SearchField } from '../../components/FilterBar';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/ListState';
import { Pagination } from '../../components/Pagination';
import { useToast } from '../../components/Toaster';
import { applyServerErrors } from '../../lib/formErrors';
import { formatQuantity } from '../../lib/labels';
import { readListQuery, type ListQueryOptions, type ListQueryState } from '../../lib/listQuery';
import { useListQuery } from '../../lib/useListQuery';
import { cellSchema, emptyCellForm, toCellInput, type CellFormValues } from './schemas';

export const CELL_LIST_OPTIONS: ListQueryOptions = {
  filters: ['zone', 'is_active', 'has_capacity'],
  defaultOrdering: 'code',
};

export function buildCellsQuery(state: ListQueryState): CellsQuery {
  const isActive = state.filters['is_active'];
  const hasCapacity = state.filters['has_capacity'];
  return {
    page: state.page,
    page_size: state.pageSize,
    search: state.search === '' ? undefined : state.search,
    ordering: state.ordering === '' ? undefined : state.ordering,
    zone: state.filters['zone'] || undefined,
    is_active: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
    has_capacity: hasCapacity === 'true' ? true : hasCapacity === 'false' ? false : undefined,
  };
}

export async function cellListLoader({ request }: LoaderFunctionArgs) {
  const state = readListQuery(new URL(request.url).searchParams, CELL_LIST_OPTIONS);
  const query = buildCellsQuery(state);
  await queryClient.ensureQueryData({
    queryKey: queryKeys.cells.list(query),
    queryFn: () => listCells(query),
  });
  return null;
}

interface CellFormProps {
  initial?: WarehouseCellDto;
  pending: boolean;
  onSubmit: (values: CellFormValues) => Promise<void>;
}

function CellForm({ initial, pending, onSubmit }: CellFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CellFormValues>({
    resolver: zodResolver(cellSchema),
    defaultValues: initial
      ? {
          code: initial.code,
          zone: initial.zone,
          capacity: initial.capacity === null || initial.capacity === undefined ? '' : String(initial.capacity),
          is_active: initial.is_active ?? true,
        }
      : emptyCellForm,
  });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
    } catch (error) {
      applyServerErrors(error, setError, {
        accepts: (path) => ['code', 'zone', 'capacity', 'is_active'].includes(path),
      });
    }
  });

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="form__grid">
        <TextField id="cell-code" label="Код ячейки" required error={errors.code?.message} {...register('code')} />
        <TextField id="cell-zone" label="Зона" required error={errors.zone?.message} {...register('zone')} />
        <TextField
          id="cell-capacity"
          label="Вместимость"
          hint="Пусто — без ограничения"
          inputMode="decimal"
          error={errors.capacity?.message}
          {...register('capacity')}
        />
      </div>

      <div className="field field--checkbox">
        <input id="cell-active" type="checkbox" {...register('is_active')} />
        <label className="field__label" htmlFor="cell-active">
          Ячейка активна
        </label>
      </div>

      {errors.root ? (
        <p className="form__error" role="alert">
          {errors.root.message}
        </p>
      ) : null}

      <div className="form__actions">
        <button type="submit" className="button button--primary" disabled={pending || isSubmitting}>
          {initial ? 'Сохранить ячейку' : 'Создать ячейку'}
        </button>
      </div>
    </form>
  );
}

export function CellListPage() {
  const toast = useToast();
  const list = useListQuery(CELL_LIST_OPTIONS);
  const query = buildCellsQuery(list.state);
  const { data, isPending, isError, error, refetch } = useCells(query);
  const createCell = useCreateCell();
  const updateCell = useUpdateCell();
  const [editing, setEditing] = useState<WarehouseCellDto | null>(null);

  const columns: Column<WarehouseCellDto>[] = [
    { key: 'code', title: 'Код', sortField: 'code', render: (row) => row.code },
    { key: 'zone', title: 'Зона', sortField: 'zone', render: (row) => row.zone },
    {
      key: 'capacity',
      title: 'Вместимость',
      sortField: 'capacity',
      render: (row) => (row.capacity === null || row.capacity === undefined ? 'без ограничения' : formatQuantity(row.capacity)),
      hideOnNarrow: true,
    },
    { key: 'used_quantity', title: 'Занято', render: (row) => formatQuantity(row.used_quantity) },
    {
      key: 'is_active',
      title: 'Активна',
      render: (row) => (row.is_active === false ? 'нет' : 'да'),
      hideOnNarrow: true,
    },
    {
      key: 'actions',
      title: 'Действия',
      render: (row) => (
        <button type="button" className="button button--ghost" onClick={() => setEditing(row)}>
          Изменить
        </button>
      ),
    },
  ];

  return (
    <div className="page">
      <h1 className="page__title">Ячейки хранения</h1>
      <p className="page__lead">
        Код ячейки уникален, вместимость можно не задавать — тогда ячейка без ограничения.
      </p>

      <FilterBar
        onReset={() => {
          list.setFilter('zone', undefined);
          list.setFilter('is_active', undefined);
          list.setFilter('has_capacity', undefined);
          list.setSearchInput('');
        }}
      >
        <SearchField
          id="cells-search"
          label="Поиск"
          value={list.searchInput}
          placeholder="код или зона"
          onChange={list.setSearchInput}
        />
        <FilterSelect
          id="cells-active"
          label="Активность"
          value={list.state.filters['is_active'] ?? ''}
          options={[
            { value: '', label: 'Все ячейки' },
            { value: 'true', label: 'Только активные' },
            { value: 'false', label: 'Только неактивные' },
          ]}
          onChange={(value) => list.setFilter('is_active', value)}
        />
        <FilterSelect
          id="cells-capacity"
          label="Вместимость"
          value={list.state.filters['has_capacity'] ?? ''}
          options={[
            { value: '', label: 'Любая' },
            { value: 'true', label: 'С ограничением' },
            { value: 'false', label: 'Без ограничения' },
          ]}
          onChange={(value) => list.setFilter('has_capacity', value)}
        />
      </FilterBar>

      <details className="panel" open={editing !== null}>
        <summary className="panel__summary">
          {editing ? `Изменить ячейку ${editing.code}` : 'Добавить ячейку'}
        </summary>
        <CellForm
          key={editing ? `edit-${editing.id}` : 'create'}
          initial={editing ?? undefined}
          pending={createCell.isPending || updateCell.isPending}
          onSubmit={async (values) => {
            const input = toCellInput(values);
            if (editing) {
              await updateCell.mutateAsync({ id: editing.id, input });
              toast.push('Ячейка сохранена', 'success');
              setEditing(null);
            } else {
              await createCell.mutateAsync(input);
              toast.push('Ячейка добавлена', 'success');
            }
          }}
        />
      </details>

      {isPending ? <TableSkeleton columns={columns.length} /> : null}
      {isError ? <ErrorState error={error} onRetry={() => void refetch()} /> : null}

      {data && data.results.length === 0 ? (
        <EmptyState title="Ячеек по этому отбору нет" description="Добавьте первую ячейку." />
      ) : null}

      {data && data.results.length > 0 ? (
        <>
          <DataTable
            caption="Справочник ячеек хранения"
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
