/**
 * Схемы проверки форм документов и преобразование значений в тело запроса.
 *
 * Схемы лежат в одном месте (Ф5): и форма, и тесты используют их же. Значения
 * полей — строки, как их отдаёт DOM; числа приводятся один раз, в `to...Payload`,
 * поэтому ошибки проверки показываются на конкретном поле, а не «где-то в форме».
 */
import { z } from 'zod';

import type { DocumentStatus, DocumentWriteInput, PickCellsInput } from '../../api/types';

/** Десятичное число больше нуля: принимаем и точку, и запятую. */
export function isPositiveDecimal(value: string): boolean {
  const parsed = Number(value.trim().replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0;
}

/** Неотрицательное число: для фактических количеств при инвентаризации. */
export function isNonNegativeDecimal(value: string): boolean {
  const parsed = Number(value.trim().replace(',', '.'));
  return Number.isFinite(parsed) && parsed >= 0;
}

export function toNumber(value: string): number {
  return Number(value.trim().replace(',', '.'));
}

export const documentLineSchema = z.object({
  product: z.string().min(1, 'Выберите товар'),
  cell: z.string(),
  quantity: z
    .string()
    .trim()
    .min(1, 'Укажите количество')
    .refine(isPositiveDecimal, 'Количество должно быть больше нуля'),
});

export const documentFormSchema = z.object({
  doc_type: z.enum(['income', 'outcome']),
  number: z.string().max(32, 'Не больше 32 символов'),
  comment: z.string().max(500, 'Не больше 500 символов'),
  lines: z.array(documentLineSchema).min(1, 'Добавьте хотя бы одну строку'),
});

export type DocumentFormValues = z.infer<typeof documentFormSchema>;
export type DocumentLineValues = z.infer<typeof documentLineSchema>;

export const emptyDocumentLine: DocumentLineValues = { product: '', cell: '', quantity: '1' };

export function emptyDocumentForm(): DocumentFormValues {
  return { doc_type: 'income', number: '', comment: '', lines: [{ ...emptyDocumentLine }] };
}

/** Значения формы → тело запроса `POST /api/documents/`. */
export function toDocumentPayload(values: DocumentFormValues): DocumentWriteInput {
  return {
    doc_type: values.doc_type,
    number: values.number.trim(),
    comment: values.comment.trim(),
    lines: values.lines.map((line) => ({
      product: toNumber(line.product),
      cell: line.cell === '' ? null : toNumber(line.cell),
      quantity: toNumber(line.quantity),
    })),
  };
}

export const transitionSchema = z.object({
  comment: z.string().max(500, 'Не больше 500 символов'),
});

export type TransitionValues = z.infer<typeof transitionSchema>;

export const pickCellsSchema = z.object({
  product: z.string().min(1, 'Выберите товар'),
  quantity: z
    .string()
    .trim()
    .min(1, 'Укажите количество')
    .refine(isPositiveDecimal, 'Количество должно быть больше нуля'),
  cell: z.string(),
});

export type PickCellsValues = z.infer<typeof pickCellsSchema>;

export function emptyPickCellsForm(): PickCellsValues {
  return { product: '', quantity: '1', cell: '' };
}

/** Значения формы → тело запроса `POST /api/documents/pick-cells/`. */
export function toPickCellsPayload(values: PickCellsValues): PickCellsInput {
  return {
    product: toNumber(values.product),
    quantity: toNumber(values.quantity),
    cell: values.cell === '' ? null : toNumber(values.cell),
  };
}

/** Переходы, которые вообще бывают у документа: остальное — не наша забота. */
export const KNOWN_TRANSITIONS: readonly DocumentStatus[] = ['posted', 'cancelled'];

/** Оставляет только те переходы, которые сервер разрешил текущему пользователю. */
export function selectAllowedTransitions(allowed: readonly string[]): DocumentStatus[] {
  return KNOWN_TRANSITIONS.filter((target) => allowed.includes(target));
}
