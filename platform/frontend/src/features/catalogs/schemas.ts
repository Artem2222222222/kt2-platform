/**
 * Схемы справочников: товары и ячейки хранения.
 *
 * Значения — строки; `to...Payload` превращает их в тело запроса, пустые
 * необязательные поля становятся `null` или `undefined`, а не пустой строкой.
 */
import { z } from 'zod';

import type { ProductInput, ProductUnit, WarehouseCellInput } from '../../api/types';
import { toNumber } from '../documents/schemas';

export const productUnits = ['piece', 'kg', 'liter', 'pack'] as const;

export const productSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(1, 'Укажите артикул')
    .max(32, 'Артикул не длиннее 32 символов'),
  name: z.string().trim().min(1, 'Укажите название').max(255, 'Название не длиннее 255 символов'),
  unit: z.enum(productUnits),
  description: z.string().max(500, 'Описание не длиннее 500 символов'),
  is_active: z.boolean(),
});

export type ProductFormValues = z.infer<typeof productSchema>;

export const emptyProductForm: ProductFormValues = {
  sku: '',
  name: '',
  unit: 'piece',
  description: '',
  is_active: true,
};

export function toProductInput(values: ProductFormValues): ProductInput {
  return {
    sku: values.sku.trim(),
    name: values.name.trim(),
    unit: values.unit as ProductUnit,
    description: values.description.trim(),
    is_active: values.is_active,
  };
}

export const cellSchema = z.object({
  code: z.string().trim().min(1, 'Укажите код ячейки').max(32, 'Код не длиннее 32 символов'),
  zone: z.string().trim().min(1, 'Укажите зону').max(32, 'Зона не длиннее 32 символов'),
  capacity: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || (Number.isFinite(Number(value.replace(',', '.'))) && Number(value.replace(',', '.')) > 0),
      'Вместимость — положительное число или пусто',
    ),
  is_active: z.boolean(),
});

export type CellFormValues = z.infer<typeof cellSchema>;

export const emptyCellForm: CellFormValues = {
  code: '',
  zone: '',
  capacity: '',
  is_active: true,
};

export function toCellInput(values: CellFormValues): WarehouseCellInput {
  return {
    code: values.code.trim(),
    zone: values.zone.trim(),
    capacity: values.capacity === '' ? null : toNumber(values.capacity),
    is_active: values.is_active,
  };
}
