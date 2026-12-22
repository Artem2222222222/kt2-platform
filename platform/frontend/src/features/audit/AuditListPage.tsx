/**
 * Журнал аудита (расширение Р9, раздел администратора).
 *
 * Показывает, кто, что и когда менял: объект, действие, разницу по полям и
 * комментарий. Состояние отбора (действие, объект, период, поиск, сортировка,
 * страница) живёт в адресе — ссылкой на конкретный отбор можно поделиться,
 * а загрузчик маршрута предзагружает первую страницу (Ф4, Ф6).
 *
 * Доступ решает сервер (`IsAdminUser`): кладовщик и логист получат 403.
 */
import { type LoaderFunctionArgs } from 'react-router';

import { listAudit, type AuditQuery } from '../../api/endpoints';
import { useAuditRecords } from '../../api/hooks/useAudit';
import { queryKeys } from '../../api/keys';
import { queryClient } from '../../api/queryClient';
import type { AuditChanges, AuditRecordDto } from '../../api/types';
import { DataTable, type Column } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchField } from '../../components/FilterBar';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/ListState';
import { Pagination } from '../../components/Pagination';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDateTime } from '../../lib/labels';
import { readListQuery, type ListQueryOptions, type ListQueryState } from '../../lib/listQuery';
import { useListQuery } from '../../lib/useListQuery';

export const AUDIT_LIST_OPTIONS: ListQueryOptions = {
  filters: ['action', 'entity', 'period'],
  defaultOrdering: '-created_at',
};

type AuditActionValue = NonNullable<AuditRecordDto['action']>;

/** Значения действия из схемы: по ним же проверяем фильтр из адреса. */
const KNOWN_ACTIONS: readonly AuditActionValue[] = [
  'created',
  'updated',
  'deleted',
  'posted',
  'cancelled',
  'started',
  'completed',
];

const ACTIONS: { value: AuditActionValue | ''; label: string }[] = [
  { value: '', label: 'Все действия' },
  { value: 'created', label: 'Создание' },
  { value: 'updated', label: 'Изменение' },
  { value: 'deleted', label: 'Удаление' },
  { value: 'posted', label: 'Проведение' },
  { value: 'cancelled', label: 'Отмена' },
  { value: 'started', label: 'Начало подсчёта' },
  { value: 'completed', label: 'Завершение подсчёта' },
];

const ENTITIES = [
  { value: '', label: 'Все объекты' },
  { value: 'Документ', label: 'Документы' },
  { value: 'Инвентаризация', label: 'Инвентаризации' },
  { value: 'Товар', label: 'Товары' },
  { value: 'Ячейка хранения', label: 'Ячейки' },
];

const PERIODS = [
  { value: '', label: 'За всё время' },
  { value: 'day', label: 'За сутки' },
  { value: 'week', label: 'За неделю' },
  { value: 'month', label: 'За месяц' },
];

const PERIOD_DAYS: Record<string, number> = { day: 1, week: 7, month: 30 };

/** Начало периода для фильтра: адрес хранит слово, API — момент времени. */
export function createdAfter(period: string, now: Date = new Date()): string | undefined {
  const days = PERIOD_DAYS[period];
  if (!days) return undefined;
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
}

const ACTION_TONE: Record<string, 'neutral' | 'success' | 'danger' | 'info'> = {
  created: 'success',
  updated: 'info',
  deleted: 'danger',
  posted: 'success',
  cancelled: 'danger',
  started: 'info',
  completed: 'success',
};

/** Состояние из адреса → параметры запроса к API. */
export function buildAuditQuery(state: ListQueryState): AuditQuery {
  // Значение из адреса — произвольная строка: берём его только если оно есть
  // в списке действий, иначе API получил бы неизвестное значение.
  const action = KNOWN_ACTIONS.find((value) => value === state.filters['action']);
  const entity = state.filters['entity'];

  return {
    page: state.page,
    page_size: state.pageSize,
    search: state.search === '' ? undefined : state.search,
    ordering: state.ordering === '' ? undefined : state.ordering,
    action,
    entity: ENTITIES.some((option) => option.value === entity) ? entity : undefined,
    created_after: createdAfter(state.filters['period'] ?? ''),
  };
}

export async function auditListLoader({ request }: LoaderFunctionArgs) {
  const state = readListQuery(new URL(request.url).searchParams, AUDIT_LIST_OPTIONS);
  const query = buildAuditQuery(state);
  await queryClient.ensureQueryData({
    queryKey: queryKeys.audit.list(query),
    queryFn: () => listAudit(query),
  });
  return null;
}

/** Разница по полям: «Название: было → стало». */
function ChangesCell({ changes }: { changes: AuditRecordDto['changes'] }) {
  // Схема описывает изменения как unknown: это свободный JSON, а ключи — это
  // человекочитаемые названия полей (их подставляет сервер).
  const entries = Object.entries((changes ?? {}) as AuditChanges);
  if (entries.length === 0) return <span className="text-muted">—</span>;

  return (
    <ul className="changes">
      {entries.map(([field, [before, after]]) => (
        <li key={field}>
          <strong>{field}</strong>: {before ?? '—'} → {after ?? '—'}
        </li>
      ))}
    </ul>
  );
}

export function AuditListPage() {
  const list = useListQuery(AUDIT_LIST_OPTIONS);
  const query = buildAuditQuery(list.state);
  const { data, isPending, isError, error, refetch, isFetching } = useAuditRecords(query);

  const columns: Column<AuditRecordDto>[] = [
    {
      key: 'created_at',
      title: 'Когда',
      sortField: 'created_at',
      render: (record) => formatDateTime(record.created_at),
    },
    {
      key: 'actor_name',
      title: 'Кто',
      render: (record) => record.actor_name || 'система',
    },
    {
      key: 'action',
      title: 'Действие',
      sortField: 'action',
      render: (record) => (
        <StatusBadge
          label={record.action_display}
          tone={ACTION_TONE[record.action ?? 'updated'] ?? 'neutral'}
        />
      ),
    },
    {
      key: 'entity',
      title: 'Объект',
      sortField: 'entity',
      render: (record) => (
        <>
          <div>{record.entity}</div>
          <div className="text-muted">{record.object_repr}</div>
        </>
      ),
    },
    {
      key: 'changes',
      title: 'Что изменилось',
      render: (record) => <ChangesCell changes={record.changes} />,
    },
    {
      key: 'comment',
      title: 'Комментарий',
      render: (record) => record.comment || '—',
      hideOnNarrow: true,
    },
  ];

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title">Журнал действий</h1>
          <p className="page__lead">
            Кто и что менял: создания, правки, удаления и переходы документов и инвентаризаций.
            Записи пишет сервер в той же транзакции, что и само изменение.
          </p>
        </div>
      </div>

      <FilterBar onReset={list.resetFilters}>
        <SearchField
          id="audit-search"
          label="Поиск"
          value={list.searchInput}
          placeholder="объект, автор или комментарий"
          onChange={list.setSearchInput}
        />
        <FilterSelect
          id="audit-action"
          label="Действие"
          value={list.state.filters['action'] ?? ''}
          options={ACTIONS}
          onChange={(value) => list.setFilter('action', value)}
        />
        <FilterSelect
          id="audit-entity"
          label="Объект"
          value={list.state.filters['entity'] ?? ''}
          options={ENTITIES}
          onChange={(value) => list.setFilter('entity', value)}
        />
        <FilterSelect
          id="audit-period"
          label="Период"
          value={list.state.filters['period'] ?? ''}
          options={PERIODS}
          onChange={(value) => list.setFilter('period', value)}
        />
      </FilterBar>

      {isPending ? <TableSkeleton columns={columns.length} /> : null}
      {isError ? <ErrorState error={error} onRetry={() => void refetch()} /> : null}

      {data && data.results.length === 0 ? (
        <EmptyState
          title="В журнале нет записей по этому отбору"
          description="Измените фильтры или период: записи появляются, когда кто-то меняет данные."
        />
      ) : null}

      {data && data.results.length > 0 ? (
        <>
          <DataTable
            caption="Журнал действий"
            columns={columns}
            rows={data.results}
            rowKey={(record) => record.id}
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

      {isFetching && !isPending ? (
        <output className="page__note">Обновляем журнал…</output>
      ) : null}
    </div>
  );
}
