/**
 * Карточка документа: строки, журнал переходов и кнопки действий (Ф7).
 *
 * Кнопки строятся только по `allowed_transitions`, которые сервер считает для
 * текущего пользователя: кладовщик увидит «Провести», логист — «Отменить»,
 * и никаких собственных копий правил у фронтенда нет. Переход оптимистичный:
 * статус меняется сразу, а при отказе сервера откатывается (Ф4).
 */
import { useState } from 'react';
import { Link, useParams, type LoaderFunctionArgs } from 'react-router';

import { fetchDocument } from '../../api/endpoints';
import { toApiError } from '../../api/errors';
import { useDocument, useDocumentTransition } from '../../api/hooks/useDocuments';
import { queryKeys } from '../../api/keys';
import { queryClient } from '../../api/queryClient';
import type { DocumentLineDto, DocumentStatus } from '../../api/types';
import { useRoleLink } from '../../auth/session';
import { DataTable, type Column } from '../../components/DataTable';
import { ErrorState, TableSkeleton } from '../../components/ListState';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../components/Toaster';
import {
  DOCUMENT_STATUS_LABEL,
  DOCUMENT_STATUS_TONE,
  DOCUMENT_TYPE_LABEL,
  formatDateTime,
  formatQuantity,
} from '../../lib/labels';
import { DocumentTransitionForm } from './DocumentTransitionForm';
import { PrintDocumentButton } from './PrintDocumentButton';

export async function documentDetailLoader({ params }: LoaderFunctionArgs) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Response('Документ не найден', { status: 404 });
  }

  await queryClient.ensureQueryData({
    queryKey: queryKeys.documents.detail(id),
    queryFn: () => fetchDocument(id),
  });

  return { id };
}

const lineColumns: Column<DocumentLineDto>[] = [
  {
    key: 'product',
    title: 'Товар',
    render: (line) => `${line.product_sku} · ${line.product_name}`,
  },
  {
    key: 'cell',
    title: 'Ячейка',
    render: (line) => line.cell_code || 'подберётся при проведении',
  },
  {
    key: 'quantity',
    title: 'Количество',
    render: (line) => `${formatQuantity(line.quantity)} ${line.product_unit}`,
  },
  { key: 'direction', title: 'Направление', render: (line) => line.direction_display },
];

export function DocumentDetailPage() {
  const params = useParams();
  const documentId = Number(params.id);
  const roleLink = useRoleLink('');
  const toast = useToast();
  const [transitionError, setTransitionError] = useState<string | null>(null);

  const { data, isPending, isError, error, refetch } = useDocument(documentId);
  const transition = useDocumentTransition(documentId);

  const runTransition = (target: DocumentStatus, comment: string) => {
    setTransitionError(null);
    transition.mutate(
      { target, comment },
      {
        onSuccess: (document) => {
          toast.push(`Документ переведён в статус «${document.status_display}»`, 'success');
        },
        onError: (mutationError) => {
          // Оптимистичное изменение уже откатилось — объясняем почему.
          setTransitionError(toApiError(mutationError).message);
          toast.push('Переход отклонён, статус не изменился', 'error');
        },
      },
    );
  };

  if (isPending) return <TableSkeleton columns={4} label="Загрузка документа" />;
  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return null;

  const status: DocumentStatus = data.status ?? 'draft';

  return (
    <div className="page">
      <p className="breadcrumbs">
        <Link to={`${roleLink}/documents`}>← Все документы</Link>
      </p>

      <div className="page__header">
        <div>
          <h1 className="page__title">{data.number || `Документ №${data.id}`}</h1>
          <p className="page__lead">
            {DOCUMENT_TYPE_LABEL[data.doc_type]} · автор {data.author_username} · создан{' '}
            {formatDateTime(data.created_at)}
          </p>
        </div>
        <StatusBadge label={DOCUMENT_STATUS_LABEL[status]} tone={DOCUMENT_STATUS_TONE[status]} />
      </div>

      {/* Печатная форма формируется на сервере и открывается в новой вкладке. */}
      <PrintDocumentButton documentId={data.id} />

      <dl className="facts">
        <div className="facts__item">
          <dt>Проведён</dt>
          <dd>{formatDateTime(data.posted_at)}</dd>
        </div>
        <div className="facts__item">
          <dt>Отменён</dt>
          <dd>{formatDateTime(data.cancelled_at)}</dd>
        </div>
        <div className="facts__item">
          <dt>Всего по документу</dt>
          <dd>{formatQuantity(data.total_quantity)}</dd>
        </div>
        <div className="facts__item">
          <dt>Комментарий</dt>
          <dd>{data.comment || '—'}</dd>
        </div>
      </dl>

      <DocumentTransitionForm
        allowedTransitions={data.allowed_transitions}
        pending={transition.isPending}
        error={transitionError ?? undefined}
        onTransition={({ target, comment }) => runTransition(target, comment)}
      />

      <section className="section" aria-labelledby="lines-title">
        <h2 className="section__title" id="lines-title">
          Строки документа
        </h2>
        {data.lines.length === 0 ? (
          <p className="state__text">Строк нет.</p>
        ) : (
          <DataTable
            caption="Строки документа"
            columns={lineColumns}
            rows={data.lines}
            rowKey={(line) => line.id}
          />
        )}
      </section>

      <section className="section" aria-labelledby="history-title">
        <h2 className="section__title" id="history-title">
          Журнал переходов
        </h2>
        {data.history.length === 0 ? (
          <p className="state__text">Документ ещё не менял статус.</p>
        ) : (
          <ol className="history">
            {data.history.map((entry) => (
              <li className="history__item" key={entry.id}>
                <span className="history__status">
                  {entry.from_status_display} → {entry.to_status_display}
                </span>
                <span className="history__meta">
                  {entry.changed_by_username ?? 'система'} · {formatDateTime(entry.created_at)}
                </span>
                {entry.comment ? <span className="history__comment">{entry.comment}</span> : null}
              </li>
            ))}
          </ol>
        )}
      </section>

      <p className="page__note">
        <Link to={`${roleLink}/movements?document=${data.id}`}>
          Показать движения товара по этому документу
        </Link>
      </p>
    </div>
  );
}
