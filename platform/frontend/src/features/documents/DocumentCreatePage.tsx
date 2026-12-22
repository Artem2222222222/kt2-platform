/**
 * Создание черновика документа.
 *
 * Справочники для строк (товары и ячейки) предзагружает загрузчик маршрута,
 * поэтому форма открывается с уже готовыми списками (Ф4). Ошибки сервера
 * раскладывает по полям сама форма (`applyServerErrors`), здесь остаётся только
 * сообщить об успехе и вернуть пользователя к списку: сортировка по умолчанию —
 * по дате создания, поэтому новый черновик окажется сверху.
 */
import { useNavigate } from 'react-router';

import { listCells, listProducts, type CellsQuery, type ProductsQuery } from '../../api/endpoints';
import { useCreateDocument } from '../../api/hooks/useDocuments';
import { useCells, useProducts } from '../../api/hooks/useWarehouse';
import { queryKeys } from '../../api/keys';
import { queryClient } from '../../api/queryClient';
import type { DocumentWriteInput } from '../../api/types';
import { useRoleLink } from '../../auth/session';
import { ErrorState, TableSkeleton } from '../../components/ListState';
import { useToast } from '../../components/Toaster';
import { DocumentForm } from './DocumentForm';

/** Ограниченные справочники для выпадающих списков формы. */
export const FORM_PRODUCTS_QUERY = { page_size: 100, ordering: 'sku' } satisfies ProductsQuery;
export const FORM_CELLS_QUERY = { page_size: 100, ordering: 'zone' } satisfies CellsQuery;

export async function documentCreateLoader() {
  await Promise.all([
    queryClient.ensureQueryData({
      queryKey: queryKeys.products.list(FORM_PRODUCTS_QUERY),
      queryFn: () => listProducts(FORM_PRODUCTS_QUERY),
    }),
    queryClient.ensureQueryData({
      queryKey: queryKeys.cells.list(FORM_CELLS_QUERY),
      queryFn: () => listCells(FORM_CELLS_QUERY),
    }),
  ]);
  return null;
}

export function DocumentCreatePage() {
  const navigate = useNavigate();
  const roleLink = useRoleLink('');
  const toast = useToast();
  const createDocument = useCreateDocument();

  const products = useProducts(FORM_PRODUCTS_QUERY);
  const cells = useCells(FORM_CELLS_QUERY);

  const loading = products.isPending || cells.isPending;
  const failed = products.isError || cells.isError;

  const submit = async (payload: DocumentWriteInput) => {
    await createDocument.mutateAsync(payload);
    toast.push('Черновик создан. Провести документ можно из карточки.', 'success');
    void navigate(`${roleLink}/documents`);
  };

  return (
    <div className="page">
      <h1 className="page__title">Новый документ</h1>
      <p className="page__lead">
        Черновик не меняет остатки: приход и расход вступают в силу при проведении. Ячейку
        в строке расхода можно не указывать — сервис подберёт её сам.
      </p>

      {loading ? <TableSkeleton rows={4} columns={3} label="Загрузка справочников" /> : null}

      {failed ? (
        <ErrorState
          error={products.error ?? cells.error}
          onRetry={() => {
            void products.refetch();
            void cells.refetch();
          }}
        />
      ) : null}

      {products.data && cells.data ? (
        <DocumentForm
          products={products.data.results}
          cells={cells.data.results}
          pending={createDocument.isPending}
          onSubmit={submit}
        />
      ) : null}
    </div>
  );
}
