/**
 * Справочник сотрудников — раздел администратора (Ф7).
 *
 * Доступен только роли «Администратор»: маршрут защищён загрузчиком, а API
 * отвечает 403 остальным. Данные только читаются: сотрудников ведут в
 * admin-панели Django.
 */
import type { LoaderFunctionArgs } from 'react-router';

import { listEmployees, type EmployeesQuery } from '../../api/endpoints';
import { useEmployees } from '../../api/hooks/useWarehouse';
import { queryKeys } from '../../api/keys';
import { queryClient } from '../../api/queryClient';
import type { EmployeeDto } from '../../api/types';
import { DataTable, type Column } from '../../components/DataTable';
import { FilterBar, SearchField } from '../../components/FilterBar';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/ListState';
import { Pagination } from '../../components/Pagination';
import { formatDate } from '../../lib/labels';
import { readListQuery, type ListQueryOptions, type ListQueryState } from '../../lib/listQuery';
import { useListQuery } from '../../lib/useListQuery';

export const EMPLOYEE_LIST_OPTIONS: ListQueryOptions = {
  defaultOrdering: 'full_name',
};

/**
 * У справочника сотрудников API принимает только номер страницы: фильтров,
 * поиска и сортировки у него нет, поэтому и в запрос уходит только `page`.
 */
export function buildEmployeesQuery(state: ListQueryState): EmployeesQuery {
  return { page: state.page };
}

export async function employeeListLoader({ request }: LoaderFunctionArgs) {
  const state = readListQuery(new URL(request.url).searchParams, EMPLOYEE_LIST_OPTIONS);
  const query = buildEmployeesQuery(state);
  await queryClient.ensureQueryData({
    queryKey: queryKeys.employees.list(query),
    queryFn: () => listEmployees(query),
  });
  return null;
}

const columns: Column<EmployeeDto>[] = [
  { key: 'full_name', title: 'ФИО', sortField: 'full_name', render: (row) => row.full_name },
  { key: 'position', title: 'Должность', render: (row) => row.position },
  {
    key: 'department',
    title: 'Отдел',
    render: (row) => row.department_name || '—',
    hideOnNarrow: true,
  },
  { key: 'hired_at', title: 'Принят', render: (row) => formatDate(row.hired_at) },
];

export function EmployeeListPage() {
  const list = useListQuery(EMPLOYEE_LIST_OPTIONS);
  const query = buildEmployeesQuery(list.state);
  const { data, isPending, isError, error, refetch } = useEmployees(query);

  return (
    <div className="page">
      <h1 className="page__title">Сотрудники</h1>
      <p className="page__lead">
        Раздел остался от каркаса платформы. Изменения — в admin-панели Django, она доступна
        только администратору.
      </p>

      <FilterBar onReset={() => list.setSearchInput('')}>
        <SearchField
          id="employees-search"
          label="Поиск"
          value={list.searchInput}
          placeholder="ФИО или должность"
          onChange={list.setSearchInput}
        />
      </FilterBar>

      {isPending ? <TableSkeleton columns={columns.length} /> : null}
      {isError ? <ErrorState error={error} onRetry={() => void refetch()} /> : null}

      {data && data.results.length === 0 ? <EmptyState title="Сотрудников нет" /> : null}

      {data && data.results.length > 0 ? (
        <>
          <DataTable
            caption="Справочник сотрудников"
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
          />
        </>
      ) : null}
    </div>
  );
}
