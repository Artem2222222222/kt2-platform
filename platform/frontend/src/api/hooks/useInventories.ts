/**
 * Инвентаризация: список, карточка, начало подсчёта, ввод факта и отмена.
 *
 * Завершение инвентаризации меняет остатки и создаёт документ расхождений
 * (сложная часть варианта), поэтому после него инвалидируются и остатки,
 * и документы, и сводка.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { InventoriesQuery } from '../endpoints';
import {
  addInventoryLine,
  cancelInventory,
  completeInventory,
  createInventory,
  fetchInventory,
  listInventories,
  startInventory,
} from '../endpoints';
import { queryKeys } from '../keys';
import type {
  InventoryCompleteInput,
  InventoryDto,
  InventoryLineCreateInput,
  InventoryWriteInput,
} from '../types';

export function useInventories(query: InventoriesQuery) {
  return useQuery({
    queryKey: queryKeys.inventories.list(query),
    queryFn: () => listInventories(query),
  });
}

export function useInventory(id: number) {
  return useQuery({
    queryKey: queryKeys.inventories.detail(id),
    queryFn: () => fetchInventory(id),
  });
}

export function useCreateInventory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: InventoryWriteInput) => createInventory(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventories.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

export function useStartInventory(id: number) {
  const queryClient = useQueryClient();
  return useMutation<InventoryDto, Error, void>({
    mutationFn: () => startInventory(id),
    onSuccess: (inventory) => {
      queryClient.setQueryData(queryKeys.inventories.detail(id), inventory);
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventories.root });
    },
  });
}

export function useCompleteInventory(id: number) {
  const queryClient = useQueryClient();
  return useMutation<InventoryDto, Error, InventoryCompleteInput>({
    mutationFn: (input) => completeInventory(id, input),
    onSuccess: (inventory) => {
      queryClient.setQueryData(queryKeys.inventories.detail(id), inventory);
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventories.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.documents.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.stock.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.movements.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

export function useAddInventoryLine(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: InventoryLineCreateInput) => addInventoryLine(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventories.detail(id) });
    },
  });
}

export function useCancelInventory(id: number) {
  const queryClient = useQueryClient();
  return useMutation<InventoryDto, Error, string | undefined>({
    mutationFn: (comment) => cancelInventory(id, { comment: comment ?? '' }),
    onSuccess: (inventory) => {
      queryClient.setQueryData(queryKeys.inventories.detail(id), inventory);
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventories.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}
