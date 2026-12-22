/**
 * Схемы форм документов (Ф5): проверка значений и преобразование в тело запроса.
 */
import { describe, expect, it } from 'vitest';

import {
  documentFormSchema,
  emptyDocumentForm,
  pickCellsSchema,
  selectAllowedTransitions,
  toDocumentPayload,
  toPickCellsPayload,
  transitionSchema,
} from './schemas';

describe('documentFormSchema', () => {
  it('требует товар и положительное количество в каждой строке', () => {
    const result = documentFormSchema.safeParse({
      doc_type: 'income',
      number: '',
      comment: '',
      lines: [{ product: '', cell: '', quantity: '0' }],
    });

    expect(result.success).toBe(false);
    const errors = result.error?.issues.map((issue) => issue.message) ?? [];
    expect(errors).toContain('Выберите товар');
    expect(errors).toContain('Количество должно быть больше нуля');
  });

  it('запрещает документ без строк', () => {
    const result = documentFormSchema.safeParse({ ...emptyDocumentForm(), lines: [] });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('Добавьте хотя бы одну строку');
  });

  it('принимает дробное количество с запятой', () => {
    const result = documentFormSchema.safeParse({
      doc_type: 'outcome',
      number: 'OUT-1',
      comment: 'Отгрузка',
      lines: [{ product: '1', cell: '', quantity: '2,5' }],
    });

    expect(result.success).toBe(true);
  });

  it('ограничивает длину комментария', () => {
    const result = documentFormSchema.safeParse({
      ...emptyDocumentForm(),
      comment: 'x'.repeat(501),
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('Не больше 500 символов');
  });
});

describe('toDocumentPayload', () => {
  it('пустую ячейку отправляет как null — сервис подберёт её сам', () => {
    const payload = toDocumentPayload({
      doc_type: 'outcome',
      number: '  OUT-7 ',
      comment: ' списание ',
      lines: [
        { product: '1', cell: '', quantity: '2,5' },
        { product: '2', cell: '3', quantity: '1' },
      ],
    });

    expect(payload.doc_type).toBe('outcome');
    expect(payload.number).toBe('OUT-7');
    expect(payload.comment).toBe('списание');
    expect(payload.lines[0]).toEqual({ product: 1, cell: null, quantity: 2.5 });
    expect(payload.lines[1]).toEqual({ product: 2, cell: 3, quantity: 1 });
  });
});

describe('selectAllowedTransitions', () => {
  it('оставляет только переходы, разрешённые сервером', () => {
    expect(selectAllowedTransitions(['posted', 'cancelled', 'unknown'])).toEqual([
      'posted',
      'cancelled',
    ]);
    expect(selectAllowedTransitions([])).toEqual([]);
    expect(selectAllowedTransitions(['posted'])).toEqual(['posted']);
  });
});

describe('pickCellsSchema и transitionSchema', () => {
  it('требует товар и количество для плана подбора', () => {
    expect(pickCellsSchema.safeParse({ product: '', quantity: '1', cell: '' }).success).toBe(false);
    expect(pickCellsSchema.safeParse({ product: '1', quantity: '1', cell: '' }).success).toBe(true);
  });

  it('преобразует план подбора в тело запроса', () => {
    expect(toPickCellsPayload({ product: '3', quantity: '2,5', cell: '' })).toEqual({
      product: 3,
      quantity: 2.5,
      cell: null,
    });
  });

  it('комментарий к переходу необязателен, но ограничен по длине', () => {
    expect(transitionSchema.safeParse({ comment: '' }).success).toBe(true);
    expect(transitionSchema.safeParse({ comment: 'x'.repeat(501) }).success).toBe(false);
  });
});
