/**
 * Справочник товаров (Ф7: администратор и кладовщик).
 *
 * Список с фильтрами в адресе плюс форма создания и правки (React Hook Form +
 * Zod, ошибки сервера раскладываются по полям). Форма перемонтируется по ключу,
 * поэтому при переходе «создать → изменить» подставляются нужные значения.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { LoaderFunctionArgs } from 'react-router';

import { listProducts, type ProductsQuery } from '../../api/endpoints';
import { useCreateProduct, useProducts, useUpdateProduct } from '../../api/hooks/useWarehouse';
import { queryKeys } from '../../api/keys';
import { queryClient } from '../../api/queryClient';
import type { ProductDto, ProductUnit } from '../../api/types';
import { DataTable, type Column } from '../../components/DataTable';
import { SelectField, TextField } from '../../components/Field';
import { FilterBar, FilterSelect, SearchField } from '../../components/FilterBar';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/ListState';
import { Pagination } from '../../components/Pagination';
import { useToast } from '../../components/Toaster';
import { applyServerErrors } from '../../lib/formErrors';
import { formatQuantity, PRODUCT_UNIT_LABEL, PRODUCT_UNITS } from '../../lib/labels';
import { readListQuery, type ListQueryOptions, type ListQueryState } from '../../lib/listQuery';
import { useListQuery } from '../../lib/useListQuery';
import {
  emptyProductForm,
  productSchema,
  toProductInput,
  type ProductFormValues,
} from './schemas';

export const PRODUCT_LIST_OPTIONS: ListQueryOptions = {
  filters: ['unit', 'is_active'],
  defaultOrdering: 'sku',
};

export function buildProductsQuery(state: ListQueryState): ProductsQuery {
  const unit = state.filters['unit'];
  const isActive = state.filters['is_active'];
  return {
    page: state.page,
    page_size: state.pageSize,
    search: state.search === '' ? undefined : state.search,
    ordering: state.ordering === '' ? undefined : state.ordering,
    unit: PRODUCT_UNITS.find((value) => value === unit),
    is_active: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
  };
}

export async function productListLoader({ request }: LoaderFunctionArgs) {
  const state = readListQuery(new URL(request.url).searchParams, PRODUCT_LIST_OPTIONS);
  const query = buildProductsQuery(state);
  await queryClient.ensureQueryData({
    queryKey: queryKeys.products.list(query),
    queryFn: () => listProducts(query),
  });
  return null;
}

interface ProductFormProps {
  initial?: ProductDto;
  pending: boolean;
  onSubmit: (values: ProductFormValues) => Promise<void>;
}

function ProductForm({ initial, pending, onSubmit }: ProductFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: initial
      ? {
          sku: initial.sku,
          name: initial.name,
          unit: (initial.unit ?? 'piece') as ProductUnit,
          description: initial.description ?? '',
          is_active: initial.is_active ?? true,
        }
      : emptyProductForm,
  });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
    } catch (error) {
      applyServerErrors(error, setError, {
        accepts: (path) => ['sku', 'name', 'unit', 'description', 'is_active'].includes(path),
      });
    }
  });

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="form__grid">
        <TextField id="product-sku" label="Артикул" required error={errors.sku?.message} {...register('sku')} />
        <TextField id="product-name" label="Название" required error={errors.name?.message} {...register('name')} />
        <SelectField id="product-unit" label="Единица измерения" error={errors.unit?.message} {...register('unit')}>
          {PRODUCT_UNITS.map((unit) => (
            <option key={unit} value={unit}>
              {PRODUCT_UNIT_LABEL[unit]}
            </option>
          ))}
        </SelectField>
        <TextField
          id="product-description"
          label="Описание"
          error={errors.description?.message}
          {...register('description')}
        />
      </div>

      <div className="field field--checkbox">
        <input id="product-active" type="checkbox" {...register('is_active')} />
        <label className="field__label" htmlFor="product-active">
          Товар активен
        </label>
      </div>

      {errors.root ? (
        <p className="form__error" role="alert">
          {errors.root.message}
        </p>
      ) : null}

      <div className="form__actions">
        <button type="submit" className="button button--primary" disabled={pending || isSubmitting}>
          {initial ? 'Сохранить товар' : 'Создать товар'}
        </button>
      </div>
    </form>
  );
}

export function ProductListPage() {
  const toast = useToast();
  const list = useListQuery(PRODUCT_LIST_OPTIONS);
  const query = buildProductsQuery(list.state);
  const { data, isPending, isError, error, refetch } = useProducts(query);
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const [editing, setEditing] = useState<ProductDto | null>(null);

  const columns: Column<ProductDto>[] = [
    { key: 'sku', title: 'Артикул', sortField: 'sku', render: (row) => row.sku },
    { key: 'name', title: 'Название', sortField: 'name', render: (row) => row.name },
    {
      key: 'unit',
      title: 'Единица',
      sortField: 'unit',
      render: (row) => row.unit_display,
      hideOnNarrow: true,
    },
    {
      key: 'total_quantity',
      title: 'Всего на складе',
      render: (row) => formatQuantity(row.total_quantity),
    },
    {
      key: 'is_active',
      title: 'Активен',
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
      <h1 className="page__title">Товары</h1>
      <p className="page__lead">
        Читают справочник все роли склада, меняют — кладовщик и администратор.
      </p>

      <FilterBar
        onReset={() => {
          list.setFilter('unit', undefined);
          list.setFilter('is_active', undefined);
          list.setSearchInput('');
        }}
      >
        <SearchField
          id="products-search"
          label="Поиск"
          value={list.searchInput}
          placeholder="артикул, название, описание"
          onChange={list.setSearchInput}
        />
        <FilterSelect
          id="products-unit"
          label="Единица"
          value={list.state.filters['unit'] ?? ''}
          options={[
            { value: '', label: 'Все единицы' },
            ...PRODUCT_UNITS.map((unit) => ({ value: unit, label: PRODUCT_UNIT_LABEL[unit] })),
          ]}
          onChange={(value) => list.setFilter('unit', value)}
        />
        <FilterSelect
          id="products-active"
          label="Активность"
          value={list.state.filters['is_active'] ?? ''}
          options={[
            { value: '', label: 'Все товары' },
            { value: 'true', label: 'Только активные' },
            { value: 'false', label: 'Только неактивные' },
          ]}
          onChange={(value) => list.setFilter('is_active', value)}
        />
      </FilterBar>

      <details className="panel" open={editing !== null}>
        <summary className="panel__summary">
          {editing ? `Изменить товар ${editing.sku}` : 'Добавить товар'}
        </summary>
        <ProductForm
          key={editing ? `edit-${editing.id}` : 'create'}
          initial={editing ?? undefined}
          pending={createProduct.isPending || updateProduct.isPending}
          onSubmit={async (values) => {
            const input = toProductInput(values);
            if (editing) {
              await updateProduct.mutateAsync({ id: editing.id, input });
              toast.push('Товар сохранён', 'success');
              setEditing(null);
            } else {
              await createProduct.mutateAsync(input);
              toast.push('Товар добавлен', 'success');
            }
          }}
        />
      </details>

      {isPending ? <TableSkeleton columns={columns.length} /> : null}
      {isError ? <ErrorState error={error} onRetry={() => void refetch()} /> : null}

      {data && data.results.length === 0 ? (
        <EmptyState title="Товаров по этому отбору нет" description="Добавьте первый товар." />
      ) : null}

      {data && data.results.length > 0 ? (
        <>
          <DataTable
            caption="Справочник товаров"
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
