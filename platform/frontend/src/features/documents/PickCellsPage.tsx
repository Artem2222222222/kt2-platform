/**
 * Подбор ячеек под расход — сложная часть варианта (Ф7, роль логиста).
 *
 * Экран ничего не меняет: он показывает план списания и текущие остатки по
 * выбранному товару, отсортированные по возрастанию. Видно, что сервис
 * «сначала из ячеек с меньшим остатком» действительно освобождает мелкие
 * остатки, а не берёт всё из одной ячейки.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';

import { toApiError } from '../../api/errors';
import type { PickCellsResultDto, StockItemDto } from '../../api/types';
import { usePickCells } from '../../api/hooks/useDocuments';
import { useCells, useProducts, useStockItems } from '../../api/hooks/useWarehouse';
import { useRoleLink } from '../../auth/session';
import { DataTable, type Column } from '../../components/DataTable';
import { SelectField, TextField } from '../../components/Field';
import { EmptyState, ErrorState } from '../../components/ListState';
import { formatQuantity, PRODUCT_UNIT_LABEL } from '../../lib/labels';
import { applyServerErrors } from '../../lib/formErrors';
import {
  emptyPickCellsForm,
  pickCellsSchema,
  toPickCellsPayload,
  type PickCellsValues,
} from './schemas';
import { FORM_CELLS_QUERY, FORM_PRODUCTS_QUERY } from './DocumentCreatePage';

const planColumns: Column<PickCellsResultDto>[] = [
  { key: 'cell_code', title: 'Ячейка', render: (row) => row.cell_code },
  { key: 'quantity', title: 'Списать', render: (row) => formatQuantity(row.quantity) },
];

export function PickCellsPage() {
  const roleLink = useRoleLink('');
  const products = useProducts(FORM_PRODUCTS_QUERY);
  const cells = useCells(FORM_CELLS_QUERY);
  const pickCells = usePickCells();
  const [plan, setPlan] = useState<PickCellsResultDto[] | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<PickCellsValues>({
    resolver: zodResolver(pickCellsSchema),
    defaultValues: emptyPickCellsForm(),
  });

  const productValue = useWatch({ control, name: 'product' }) ?? '';
  const productId = productValue === '' ? undefined : Number(productValue);

  const stock = useStockItems(
    { product: productId, in_stock: true, ordering: 'quantity', page_size: 20 },
    { enabled: productId !== undefined },
  );

  const submit = handleSubmit(async (values) => {
    clearErrors('root');
    setPlan(null);
    try {
      const result = await pickCells.mutateAsync(toPickCellsPayload(values));
      setPlan(result);
    } catch (error) {
      applyServerErrors(error, setError, {
        accepts: (path) => path === 'product' || path === 'quantity' || path === 'cell',
      });
    }
  });

  const stockColumns: Column<StockItemDto>[] = [
    { key: 'cell_code', title: 'Ячейка', render: (row) => row.cell_code },
    { key: 'quantity', title: 'Остаток', render: (row) => formatQuantity(row.quantity) },
  ];

  return (
    <div className="page">
      <h1 className="page__title">Подбор ячеек под расход</h1>
      <p className="page__lead">
        План показывает, откуда уйдёт товар, и ничего не меняет. Порядок — по возрастанию
        остатка: сначала освобождаются ячейки, где товара меньше всего. Такое же правило
        работает при проведении расхода.
      </p>

      <form className="form form--inline" onSubmit={submit} noValidate>
        <div className="form__grid">
          <SelectField
            id="pick-product"
            label="Товар"
            required
            error={errors.product?.message}
            {...register('product')}
          >
            <option value="">— выберите товар —</option>
            {(products.data?.results ?? []).map((product) => (
              <option key={product.id} value={product.id}>
                {product.sku} · {product.name} ({PRODUCT_UNIT_LABEL[product.unit ?? 'piece']})
              </option>
            ))}
          </SelectField>

          <TextField
            id="pick-quantity"
            label="Количество к списанию"
            required
            inputMode="decimal"
            error={errors.quantity?.message}
            {...register('quantity')}
          />

          <SelectField
            id="pick-cell"
            label="Предпочитаемая ячейка"
            hint="Необязательно: если указать, она пойдёт первой"
            error={errors.cell?.message}
            {...register('cell')}
          >
            <option value="">— без предпочтения —</option>
            {(cells.data?.results ?? []).map((cell) => (
              <option key={cell.id} value={cell.id}>
                {cell.code} · {cell.zone}
              </option>
            ))}
          </SelectField>
        </div>

        {errors.root ? (
          <p className="form__error" role="alert">
            {errors.root.message}
          </p>
        ) : null}

        <div className="form__actions">
          <button type="submit" className="button button--primary" disabled={pickCells.isPending}>
            {pickCells.isPending ? 'Считаем…' : 'Показать план'}
          </button>
          <Link className="button button--ghost" to={`${roleLink}/documents/new`}>
            Создать расход
          </Link>
        </div>
      </form>

      {pickCells.isError ? <ErrorState error={toApiError(pickCells.error)} /> : null}

      {plan && plan.length === 0 ? (
        <EmptyState
          title="Товара на складе нет"
          description="Списание невозможно: ни в одной ячейке нет остатка этого товара."
        />
      ) : null}

      {plan && plan.length > 0 ? (
        <section className="section" aria-labelledby="plan-title">
          <h2 className="section__title" id="plan-title">
            План списания
          </h2>
          <DataTable
            caption="План списания по ячейкам"
            columns={planColumns}
            rows={plan}
            rowKey={(row) => row.cell}
          />
        </section>
      ) : null}

      {productId !== undefined ? (
        <section className="section" aria-labelledby="stock-title">
          <h2 className="section__title" id="stock-title">
            Остатки выбранного товара
          </h2>
          {stock.isPending ? <p className="page__note">Загружаем остатки…</p> : null}
          {stock.isError ? <ErrorState error={stock.error} onRetry={() => void stock.refetch()} /> : null}
          {stock.data && stock.data.results.length === 0 ? (
            <p className="state__text">Непустых ячеек по этому товару нет.</p>
          ) : null}
          {stock.data && stock.data.results.length > 0 ? (
            <DataTable
              caption="Остатки товара по ячейкам"
              columns={stockColumns}
              rows={stock.data.results}
              rowKey={(row) => row.id}
            />
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
