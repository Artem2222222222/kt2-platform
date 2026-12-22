/**
 * Хуки документов и оптимистичное обновление (Ф4).
 *
 * Главный тест файла: статус документа меняется сразу, а при отказе сервера
 * (недопустимый переход или нехватка товара — 400) возвращается прежний
 * статус из снимка, который вернул `onMutate`.
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { createQueryClient } from '../queryClient';
import { useDocument, useDocumentTransition } from './useDocuments';
import { draftDocument } from '../../test/fixtures';
import { documentDetailUrl, documentPostUrl } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';

function wrapperFactory() {
  const client = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

describe('useDocument', () => {
  it('загружает карточку документа по идентификатору', async () => {
    const { wrapper } = wrapperFactory();

    const { result } = renderHook(() => useDocument(draftDocument.id), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.number).toBe('IN-DEMO-0009');
    expect(result.current.data?.allowed_transitions).toEqual(['posted', 'cancelled']);
  });

  it('отдаёт ошибку 404 для чужого документа', async () => {
    const { wrapper } = wrapperFactory();

    const { result } = renderHook(() => useDocument(999), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toMatchObject({ status: 404 });
  });
});

describe('useDocumentTransition (оптимистичное обновление)', () => {
  it('сразу меняет статус, а при отказе сервера откатывает его', async () => {
    const { wrapper } = wrapperFactory();
    let releaseRequest: (() => void) | undefined;

    // Сервер отвечает отказом, но не сразу: успеваем увидеть оптимистичный статус.
    server.use(
      http.post(documentPostUrl(draftDocument.id), async () => {
        await new Promise<void>((resolve) => {
          releaseRequest = resolve;
        });
        return HttpResponse.json({ detail: 'Не хватает товара на складе.' }, { status: 400 });
      }),
    );
    const { result } = renderHook(
      () => ({
        document: useDocument(draftDocument.id),
        transition: useDocumentTransition(draftDocument.id),
      }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.document.data?.status).toBe('draft'));

    act(() => {
      result.current.transition.mutate({ target: 'posted', comment: 'Провожу' });
    });

    // Оптимистично: статус уже «проведён», кнопки скрыты до ответа сервера.
    await waitFor(() => expect(result.current.document.data?.status).toBe('posted'));
    expect(result.current.document.data?.allowed_transitions).toEqual([]);

    act(() => {
      releaseRequest?.();
    });

    await waitFor(() => expect(result.current.transition.isError).toBe(true));
    await waitFor(() => expect(result.current.document.data?.status).toBe('draft'));
    expect(result.current.document.data?.status_display).toBe('Черновик');
    expect(result.current.document.data?.allowed_transitions).toEqual(['posted', 'cancelled']);
  });

  it('после успешного перехода кладёт в кэш ответ сервера', async () => {
    const { wrapper } = wrapperFactory();

    // Мок ведёт себя как настоящий сервер: после проведения карточка меняется,
    // поэтому повторное чтение (инвалидация после мутации) возвращает «posted»,
    // а не исходный черновик.
    let stored = draftDocument;
    server.use(
      http.get(documentDetailUrl(draftDocument.id), () => HttpResponse.json(stored)),
      http.post(documentPostUrl(draftDocument.id), () => {
        stored = { ...draftDocument, status: 'posted', status_display: 'Проведён' };
        return HttpResponse.json(stored);
      }),
    );

    const { result } = renderHook(
      () => ({
        document: useDocument(draftDocument.id),
        transition: useDocumentTransition(draftDocument.id),
      }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.document.data?.status).toBe('draft'));

    await act(async () => {
      await result.current.transition.mutateAsync({ target: 'posted', comment: '' });
    });

    await waitFor(() => expect(result.current.document.data?.status).toBe('posted'));
    expect(result.current.document.data?.status_display).toBe('Проведён');
  });
});
