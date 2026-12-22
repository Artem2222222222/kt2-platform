/**
 * Список документов (Ф6, Ф7).
 *
 * Кладовщик видит только свои документы, логист и администратор — все: это
 * решает сервер (объектный уровень доступа), фронтенд лишь рисует то, что
 * пришло. Состояние списка (фильтры, поиск, сортировка, страница) живёт в
 * адресе, поэтому ссылкой на конкретный отбор можно поделиться, а загрузчик
 * маршрута предзагружает первую страницу (Ф4).
 */
import { Link, type LoaderFunctionArgs } from 'react-router';

import { listDocuments, type DocumentsQuery } from '../../api/endpoints';
import { useDocuments } from '../../api/hooks/useDocuments';
import { queryKeys } from '../../api/keys';
import { queryClient } from '../../api/queryClient';
import { ROLE, hasAnyRole } from '../../api/roles';
import type { DocumentDto, DocumentStatus, DocumentType } from '../../api/types';
import { useRoleLink, useSessionUser } from '../../auth/session';
import { DataTable, type Column } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchField } from '../../components/FilterBar';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/ListState';
import { Pagination } from '../../components/Pagination';
import { StatusBadge } from '../../components/StatusBadge';
import {
  DOCUMENT_STATUS_LABEL,
  DOCUMENT_STATUS_TONE,
  formatDateTime,
  formatQuantity,
} from '../../lib/labels';
import { readListQuery, type ListQueryOptions, type ListQueryState } from '../../lib/listQuery';
import { useListQuery } from '../../lib/useListQuery';

export const DOCUMENT_LIST_OPTIONS: ListQueryOptions = {
  filters: ['doc_type', 'status', 'has_attachment'],
  defaultOrdering: '-created_at',
};

const DOC_TYPES: DocumentType[] = ['income', 'outcome', 'adjustment'];
const STATUSES: DocumentStatus[] = ['draft', 'posted', 'cancelled'];

/** Состояние из адреса → параметры запроса. Значения проверяются по схеме. */
export function buildDocumentsQuery(state: ListQueryState): DocumentsQuery {
  const docType = state.filters['doc_type'];
  const status = state.filters['status'];
  const hasAttachment = state.filters['has_attachment'];

  return {
    page: state.page,
    page_size: state.pageSize,
    search: state.search === '' ? undefined : state.search,
    ordering: state.ordering === '' ? undefined : state.ordering,
    doc_type: DOC_TYPES.find((value) => value === docType),
    status: STATUSES.find((value) => value === status),
    has_attachment: hasAttachment === 'true' ? true : hasAttachment === 'false' ? false : undefined,
  };
}

export async function documentListLoader({ request }: LoaderFunctionArgs) {
  const state = readListQuery(new URL(request.url).searchParams, DOCUMENT_LIST_OPTIONS);
  const query = buildDocumentsQuery(state);
  await queryClient.ensureQueryData({
    queryKey: queryKeys.documents.list(query),
    queryFn: () => listDocuments(query),
  });
  return null;
}

const STATUS_FILTERS = [
  { value: '', label: 'Все статусы' },
  { value: 'draft', label: 'Черновик' },
  { value: 'posted', label: 'Проведён' },
  { value: 'cancelled', label: 'Отменён' },
];

const TYPE_FILTERS = [
  { value: '', label: 'Все типы' },
  { value: 'income', label: 'Приход' },
  { value: 'outcome', label: 'Расход' },
  { value: 'adjustment', label: 'Расхождение' },
];

const ATTACHMENT_FILTERS = [
  { value: '', label: 'Вложение — любое' },
  { value: 'true', label: 'Со вложением' },
  { value: 'false', label: 'Без вложения' },
];

export function DocumentListPage() {
  const user = useSessionUser();
  const roleLink = useRoleLink('');
  const list = useListQuery(DOCUMENT_LIST_OPTIONS);
  const query = buildDocumentsQuery(list.state);
  const { data, isPending, isError, error, refetch, isFetching } = useDocuments(query);

  const canCreate = hasAnyRole(user, [ROLE.storekeeper, ROLE.admin]);

  const columns: Column<DocumentDto>[] = [
    {
      key: 'number',
      title: 'Номер',
      sortField: 'number',
      render: (document) => (
        <Link className="table__link" to={`${roleLink}/documents/${document.id}`}>
          {document.number || `№${document.id}`}
        </Link>
      ),
    },
    {
      key: 'doc_type',
      title: 'Тип',
      sortField: 'doc_type',
      render: (document) => document.doc_type_display,
    },
    {
      key: 'status',
      title: 'Статус',
      sortField: 'status',
      render: (document) => (
        <StatusBadge
          label={DOCUMENT_STATUS_LABEL[document.status ?? 'draft']}
          tone={DOCUMENT_STATUS_TONE[document.status ?? 'draft']}
        />
      ),
    },
    {
      key: 'author',
      title: 'Автор',
      render: (document) => document.author_username,
      hideOnNarrow: true,
    },
    {
      key: 'total_quantity',
      title: 'Количество',
      render: (document) => formatQuantity(document.total_quantity),
    },
    {
      key: 'created_at',
      title: 'Создан',
      sortField: 'created_at',
      render: (document) => formatDateTime(document.created_at),
      hideOnNarrow: true,
    },
  ];

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title">Документы</h1>
          <p className="page__lead">
            {hasAnyRole(user, [ROLE.logist, ROLE.admin])
              ? 'Видны документы всех кладовщиков: логисту нужно отменять их.'
              : 'Видны только свои документы: чужой документ сервер отдаёт как 404.'}
          </p>
        </div>
        {canCreate ? (
          <Link className="button button--primary" to={`${roleLink}/documents/new`}>
            Новый документ
          </Link>
        ) : null}
      </div>

      <FilterBar
        onReset={() => {
          list.setFilter('doc_type', undefined);
          list.setFilter('status', undefined);
          list.setFilter('has_attachment', undefined);
          list.setSearchInput('');
        }}
      >
        <SearchField
          id="documents-search"
          label="Поиск"
          value={list.searchInput}
          placeholder="номер или комментарий"
          onChange={list.setSearchInput}
        />
        <FilterSelect
          id="documents-type"
          label="Тип"
          value={list.state.filters['doc_type'] ?? ''}
          options={TYPE_FILTERS}
          onChange={(value) => list.setFilter('doc_type', value)}
        />
        <FilterSelect
          id="documents-status"
          label="Статус"
          value={list.state.filters['status'] ?? ''}
          options={STATUS_FILTERS}
          onChange={(value) => list.setFilter('status', value)}
        />
        <FilterSelect
          id="documents-attachment"
          label="Вложение"
          value={list.state.filters['has_attachment'] ?? ''}
          options={ATTACHMENT_FILTERS}
          onChange={(value) => list.setFilter('has_attachment', value)}
        />
      </FilterBar>

      {isPending ? <TableSkeleton columns={columns.length} /> : null}
      {isError ? <ErrorState error={error} onRetry={() => void refetch()} /> : null}

      {data && data.results.length === 0 ? (
        <EmptyState
          title="Документов по этому отбору нет"
          description="Измените фильтры или создайте первый документ."
          action={
            canCreate ? (
              <Link className="button" to={`${roleLink}/documents/new`}>
                Новый документ
              </Link>
            ) : null
          }
        />
      ) : null}

      {data && data.results.length > 0 ? (
        <>
          <DataTable
            caption="Список документов"
            columns={columns}
            rows={data.results}
            rowKey={(document) => document.id}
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
        <output className="page__note">Обновляем список…</output>
      ) : null}
    </div>
  );
}
