/**
 * Карточка инвентаризации: начало подсчёта, ввод факта и документ расхождений.
 *
 * Завершение — транзакционная операция варианта: остатки корректируются, а по
 * расхождениям создаётся проведённый документ. Фронтенд передаёт фактические
 * количества и показывает расчётную разницу прямо в форме, чтобы кладовщик
 * видел последствия до нажатия кнопки.
 *
 * Форма живёт в отдельном компоненте: она монтируется только когда данные
 * загружены, поэтому `defaultValues` берутся из позиций один раз и ввод
 * пользователя не сбрасывается при каждом обновлении запроса.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useParams, type LoaderFunctionArgs } from 'react-router';

import { fetchInventory } from '../../api/endpoints';
import { toApiError } from '../../api/errors';
import {
  useCancelInventory,
  useCompleteInventory,
  useInventory,
  useStartInventory,
} from '../../api/hooks/useInventories';
import { queryKeys } from '../../api/keys';
import { queryClient } from '../../api/queryClient';
import { ROLE, hasAnyRole } from '../../api/roles';
import type { InventoryDto, InventoryLineDto, InventoryStatus } from '../../api/types';
import { useRoleLink, useSessionUser } from '../../auth/session';
import { DataTable, type Column } from '../../components/DataTable';
import { TextField } from '../../components/Field';
import { ErrorState, TableSkeleton } from '../../components/ListState';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../components/Toaster';
import { cx } from '../../lib/cx';
import { applyServerErrors } from '../../lib/formErrors';
import {
  formatDateTime,
  formatQuantity,
  INVENTORY_STATUS_LABEL,
  INVENTORY_STATUS_TONE,
} from '../../lib/labels';
import {
  inventoryCompleteSchema,
  toCompletePayload,
  type InventoryCompleteValues,
} from './schemas';

export async function inventoryDetailLoader({ params }: LoaderFunctionArgs) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Response('Инвентаризация не найдена', { status: 404 });
  }

  await queryClient.ensureQueryData({
    queryKey: queryKeys.inventories.detail(id),
    queryFn: () => fetchInventory(id),
  });

  return { id };
}

function actualsFrom(lines: InventoryLineDto[]): InventoryCompleteValues {
  const actuals: Record<string, string> = {};
  for (const line of lines) {
    actuals[String(line.id)] = String(line.actual_quantity ?? line.expected_quantity ?? 0);
  }
  return { comment: '', actuals };
}

export function InventoryDetailPage() {
  const params = useParams();
  const inventoryId = Number(params.id);
  const { data, isPending, isError, error, refetch } = useInventory(inventoryId);

  if (isPending) return <TableSkeleton columns={4} label="Загрузка инвентаризации" />;
  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return null;

  return <InventoryDetailContent inventory={data} />;
}

interface ActualRow {
  line: InventoryLineDto;
  actual: string;
}

function InventoryDetailContent({ inventory }: { inventory: InventoryDto }) {
  const user = useSessionUser();
  const roleLink = useRoleLink('');
  const toast = useToast();

  const inventoryId = inventory.id;
  const startInventory = useStartInventory(inventoryId);
  const completeInventory = useCompleteInventory(inventoryId);
  const cancelInventory = useCancelInventory(inventoryId);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<InventoryCompleteValues>({
    resolver: zodResolver(inventoryCompleteSchema),
    defaultValues: actualsFrom(inventory.lines),
  });

  const actuals = useWatch({ control, name: 'actuals' }) ?? {};

  const status: InventoryStatus = inventory.status ?? 'draft';
  const canCount = hasAnyRole(user, [ROLE.storekeeper, ROLE.admin]);
  const canCancel =
    hasAnyRole(user, [ROLE.logist, ROLE.admin]) && status !== 'completed' && status !== 'cancelled';
  const finished = status === 'completed' || status === 'cancelled';

  const rows: ActualRow[] = inventory.lines.map((line) => ({
    line,
    actual: actuals[String(line.id)] ?? '',
  }));

  const columns: Column<ActualRow>[] = [
    {
      key: 'product',
      title: 'Товар',
      render: (row) => `${row.line.product_sku} · ${row.line.product_name}`,
    },
    { key: 'cell', title: 'Ячейка', render: (row) => row.line.cell_code },
    {
      key: 'expected',
      title: 'По учёту',
      render: (row) => formatQuantity(row.line.expected_quantity),
    },
    {
      key: 'actual',
      title: 'Фактически',
      render: (row) =>
        finished ? (
          formatQuantity(row.line.actual_quantity)
        ) : (
          <input
            className="input input--compact"
            inputMode="decimal"
            aria-label={`Фактическое количество: ${row.line.product_name}, ячейка ${row.line.cell_code}`}
            {...register(`actuals.${row.line.id}`)}
          />
        ),
    },
    {
      key: 'difference',
      title: 'Расхождение',
      render: (row) => {
        const expected = Number(row.line.expected_quantity ?? 0);
        const actual = finished
          ? Number(row.line.actual_quantity ?? expected)
          : Number((row.actual || '0').replace(',', '.'));
        const difference = actual - expected;
        return (
          <span className={cx('difference', difference !== 0 && 'difference--changed')}>
            {difference > 0 ? '+' : ''}
            {formatQuantity(difference)}
          </span>
        );
      },
    },
  ];

  const complete = handleSubmit(async (values) => {
    try {
      const updated = await completeInventory.mutateAsync(toCompletePayload(values));
      toast.push(
        updated.discrepancy_document_number
          ? `Инвентаризация завершена, документ расхождений: ${updated.discrepancy_document_number}`
          : 'Инвентаризация завершена: расхождений нет',
        'success',
      );
    } catch (completeError) {
      applyServerErrors(completeError, setError, {
        accepts: (path) => path === 'comment' || path === 'lines' || /^lines\.\d+\./.test(path),
      });
    }
  });

  const start = () => {
    startInventory.mutate(undefined, {
      onSuccess: () => toast.push('Подсчёт начат: учётные количества зафиксированы', 'success'),
      onError: (startError) => toast.push(toApiError(startError).message, 'error'),
    });
  };

  const cancel = () => {
    cancelInventory.mutate('Отменено из интерфейса логиста', {
      onSuccess: () => toast.push('Инвентаризация отменена', 'success'),
      onError: (cancelError) => toast.push(toApiError(cancelError).message, 'error'),
    });
  };

  return (
    <div className="page">
      <p className="breadcrumbs">
        <Link to={`${roleLink}/inventories`}>← Все инвентаризации</Link>
      </p>

      <div className="page__header">
        <div>
          <h1 className="page__title">{inventory.number}</h1>
          <p className="page__lead">
            Автор {inventory.author_username} · создана {formatDateTime(inventory.created_at)}
          </p>
        </div>
        <StatusBadge label={INVENTORY_STATUS_LABEL[status]} tone={INVENTORY_STATUS_TONE[status]} />
      </div>

      <dl className="facts">
        <div className="facts__item">
          <dt>Начата</dt>
          <dd>{formatDateTime(inventory.started_at)}</dd>
        </div>
        <div className="facts__item">
          <dt>Завершена</dt>
          <dd>{formatDateTime(inventory.completed_at)}</dd>
        </div>
        <div className="facts__item">
          <dt>Охват</dt>
          <dd>{inventory.cells_count === 0 ? 'весь склад' : `${inventory.cells_count} ячеек`}</dd>
        </div>
        <div className="facts__item">
          <dt>Документ расхождений</dt>
          <dd>
            {inventory.discrepancy_document_number ? (
              <Link to={`${roleLink}/documents/${inventory.discrepancy_document}`}>
                {inventory.discrepancy_document_number}
              </Link>
            ) : (
              '—'
            )}
          </dd>
        </div>
        <div className="facts__item">
          <dt>Комментарий</dt>
          <dd>{inventory.comment || '—'}</dd>
        </div>
      </dl>

      <section className="section" aria-labelledby="inventory-actions-title">
        <h2 className="section__title" id="inventory-actions-title">
          Действия
        </h2>

        {status === 'draft' && canCount ? (
          <button
            type="button"
            className="button button--primary"
            onClick={start}
            disabled={startInventory.isPending}
          >
            {startInventory.isPending ? 'Начинаем…' : 'Начать подсчёт'}
          </button>
        ) : null}

        {status === 'draft' && !canCount ? (
          <p className="state__text">Начать подсчёт может кладовщик или администратор.</p>
        ) : null}

        {status === 'in_progress' ? (
          <form className="form form--inline" onSubmit={complete} noValidate>
            {canCount ? (
              <>
                <TextField
                  id="inventory-complete-comment"
                  label="Комментарий к завершению"
                  error={errors.comment?.message}
                  {...register('comment')}
                />
                {errors.root ? (
                  <p className="form__error" role="alert">
                    {errors.root.message}
                  </p>
                ) : null}
                <div className="form__actions">
                  <button
                    type="submit"
                    className="button button--primary"
                    disabled={completeInventory.isPending}
                  >
                    {completeInventory.isPending
                      ? 'Завершаем…'
                      : 'Завершить и скорректировать остатки'}
                  </button>
                </div>
              </>
            ) : (
              <p className="state__text">
                Ввести фактические количества может кладовщик или администратор.
              </p>
            )}
          </form>
        ) : null}

        {canCancel ? (
          <div className="form__actions">
            <button
              type="button"
              className="button button--danger"
              onClick={cancel}
              disabled={cancelInventory.isPending}
            >
              {cancelInventory.isPending ? 'Отменяем…' : 'Отменить инвентаризацию'}
            </button>
          </div>
        ) : null}

        {finished ? (
          <p className="state__text">Инвентаризация завершена: изменять её больше нельзя.</p>
        ) : null}
      </section>

      <section className="section" aria-labelledby="inventory-lines-title">
        <h2 className="section__title" id="inventory-lines-title">
          Позиции
        </h2>
        {inventory.lines.length === 0 ? (
          <p className="state__text">
            Позиций нет: они появляются при старте подсчёта по остаткам выбранных ячеек.
          </p>
        ) : (
          <DataTable
            caption="Позиции инвентаризации"
            columns={columns}
            rows={rows}
            rowKey={(row) => row.line.id}
          />
        )}
      </section>
    </div>
  );
}
