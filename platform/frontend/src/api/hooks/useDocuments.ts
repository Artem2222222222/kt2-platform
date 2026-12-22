/**
 * Документы: список, карточка, создание, правка и переходы автомата.
 *
 * Ключевое место — `useDocumentTransition`: это оптимистичное обновление (Ф4).
 * Статус в карточке меняется сразу, до ответа сервера, а кнопки переходов
 * прячутся, чтобы нельзя было нажать дважды. Если сервер отказал (недопустимый
 * переход, нехватка товара при расходе — 400), из `onMutate` возвращается
 * снимок прежнего состояния, и `onError` его восстанавливает: интерфейс не
 * показывает статус, которого на сервере нет.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { DocumentsQuery } from '../endpoints';
import {
  cancelDocument,
  createDocument,
  fetchDocument,
  listDocuments,
  pickCells,
  postDocument,
  updateDocument,
} from '../endpoints';
import { queryKeys } from '../keys';
import { DOCUMENT_STATUS_LABEL } from '../../lib/labels';
import type {
  DocumentDto,
  DocumentStatus,
  DocumentWriteInput,
  PickCellsInput,
} from '../types';

export function useDocuments(query: DocumentsQuery) {
  return useQuery({
    queryKey: queryKeys.documents.list(query),
    queryFn: () => listDocuments(query),
  });
}

export function useDocument(id: number) {
  return useQuery({
    queryKey: queryKeys.documents.detail(id),
    queryFn: () => fetchDocument(id),
  });
}

export function useCreateDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: DocumentWriteInput) => createDocument(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.documents.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

export function useUpdateDocument(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: DocumentWriteInput) => updateDocument(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.documents.root });
    },
  });
}

export interface TransitionVariables {
  /** Целевой статус из `allowed_transitions`, полученный от сервера. */
  target: DocumentStatus;
  comment?: string;
}

interface TransitionContext {
  previous?: DocumentDto;
}

/** Переход документа по автомату с оптимистичным обновлением карточки. */
export function useDocumentTransition(id: number) {
  const queryClient = useQueryClient();
  const detailKey = queryKeys.documents.detail(id);

  return useMutation<DocumentDto, Error, TransitionVariables, TransitionContext>({
    mutationFn: ({ target, comment }) =>
      target === 'cancelled'
        ? cancelDocument(id, { comment: comment ?? '' })
        : postDocument(id, { comment: comment ?? '' }),

    onMutate: async ({ target }) => {
      await queryClient.cancelQueries({ queryKey: detailKey });
      const previous = queryClient.getQueryData<DocumentDto>(detailKey);

      if (previous) {
        const optimistic: DocumentDto = {
          ...previous,
          status: target,
          status_display: DOCUMENT_STATUS_LABEL[target],
          // До ответа сервера переходы неизвестны: кнопки не показываем,
          // чтобы повторное нажатие не отправило второй запрос.
          allowed_transitions: [],
        };
        queryClient.setQueryData<DocumentDto>(detailKey, optimistic);
      }

      return { previous };
    },

    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData<DocumentDto>(detailKey, context.previous);
      }
    },

    onSuccess: (document) => {
      queryClient.setQueryData<DocumentDto>(detailKey, document);
    },

    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.documents.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.stock.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.movements.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

/** Предварительный подбор ячеек: ничего не меняет, поэтому и не инвалидирует. */
export function usePickCells() {
  return useMutation({
    mutationFn: (input: PickCellsInput) => pickCells(input),
  });
}
