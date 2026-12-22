/**
 * Схемы форм инвентаризации.
 *
 * Значения — строки (как их отдаёт DOM), преобразование в числа одно: в
 * `toCompletePayload` / `toInventoryPayload`.
 */
import { z } from 'zod';

import type { InventoryCompleteInput, InventoryWriteInput } from '../../api/types';
import { isNonNegativeDecimal, toNumber } from '../documents/schemas';

export const inventoryCreateSchema = z.object({
  number: z.string().max(32, 'Не больше 32 символов'),
  comment: z.string().max(500, 'Не больше 500 символов'),
});

export type InventoryCreateValues = z.infer<typeof inventoryCreateSchema>;

export function emptyInventoryCreateForm(): InventoryCreateValues {
  return { number: '', comment: '' };
}

export function toInventoryPayload(values: InventoryCreateValues): InventoryWriteInput {
  return { number: values.number.trim(), comment: values.comment.trim(), cells: [] };
}

/**
 * Фактические количества по позициям инвентаризации.
 *
 * Ключи `actuals` — идентификаторы позиций: так форма работает с любым числом
 * строк, не заводя по полю на каждую.
 */
export const inventoryCompleteSchema = z.object({
  comment: z.string().max(500, 'Не больше 500 символов'),
  actuals: z.record(
    z.string(),
    z
      .string()
      .trim()
      .min(1, 'Введите фактическое количество')
      .refine(isNonNegativeDecimal, 'Количество не может быть отрицательным'),
  ),
});

export type InventoryCompleteValues = z.infer<typeof inventoryCompleteSchema>;

export function toCompletePayload(values: InventoryCompleteValues): InventoryCompleteInput {
  return {
    comment: values.comment.trim(),
    lines: Object.entries(values.actuals).map(([id, actual]) => ({
      id: Number(id),
      actual_quantity: toNumber(actual),
    })),
  };
}
