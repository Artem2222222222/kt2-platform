/**
 * Запросы и изменения по справочникам, остаткам и истории движения.
 *
 * После любого изменения инвалидируется не один список, а вся ветка сущности:
 * справочник влияет и на список, и на открытые карточки, и на остатки.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type {
  CellsQuery,
  DepartmentsQuery,
  EmployeesQuery,
  MovementsQuery,
  ProductsQuery,
  StockQuery,
} from '../endpoints';
import {
  createCell,
  createProduct,
  fetchWarehouseStats,
  listCells,
  listDepartments,
  listEmployees,
  listMovements,
  listProducts,
  listStock,
  updateCell,
  updateProduct,
} from '../endpoints';
import { queryKeys } from '../keys';
import type { WarehouseCellInput, ProductInput } from '../types';

export function useWarehouseStats() {
  return useQuery({
    queryKey: queryKeys.stats(),
    queryFn: fetchWarehouseStats,
  });
}

// --------------------------------------------------------------------------- //
// Товары
// --------------------------------------------------------------------------- //

export function useProducts(query: ProductsQuery) {
  return useQuery({
    queryKey: queryKeys.products.list(query),
    queryFn: () => listProducts(query),
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProductInput) => createProduct(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.products.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: ProductInput }) => updateProduct(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.products.root });
    },
  });
}

// --------------------------------------------------------------------------- //
// Ячейки
// --------------------------------------------------------------------------- //

export function useCells(query: CellsQuery) {
  return useQuery({
    queryKey: queryKeys.cells.list(query),
    queryFn: () => listCells(query),
  });
}

export function useCreateCell() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: WarehouseCellInput) => createCell(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.cells.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

export function useUpdateCell() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: WarehouseCellInput }) => updateCell(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.cells.root });
    },
  });
}

// --------------------------------------------------------------------------- //
// Остатки и движения
// --------------------------------------------------------------------------- //

export function useStockItems(query: StockQuery, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.stock.list(query),
    queryFn: () => listStock(query),
    enabled: options.enabled ?? true,
  });
}

export function useMovements(query: MovementsQuery) {
  return useQuery({
    queryKey: queryKeys.movements.list(query),
    queryFn: () => listMovements(query),
  });
}

// --------------------------------------------------------------------------- //
// Сотрудники (только администратор)
// --------------------------------------------------------------------------- //

export function useEmployees(query: EmployeesQuery) {
  return useQuery({
    queryKey: queryKeys.employees.list(query),
    queryFn: () => listEmployees(query),
  });
}

export function useDepartments(query: DepartmentsQuery) {
  return useQuery({
    queryKey: queryKeys.employees.departments(query),
    queryFn: () => listDepartments(query),
  });
}
