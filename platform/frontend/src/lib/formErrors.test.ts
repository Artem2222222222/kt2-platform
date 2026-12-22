/**
 * Раскладка серверных ошибок по полям формы (Ф5).
 *
 * Проверяется, что ошибка строки списка попадает в нужное поле (с нотацией
 * RHF), а ошибка без поля — в общую ошибку формы.
 */
import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '../api/errors';
import { applyServerErrors } from './formErrors';

interface FakeValues {
  sku: string;
  quantity: string;
  lines: { quantity: string }[];
}

describe('applyServerErrors', () => {
  it('ставит ошибку в поле, путь которого разрешён', () => {
    const setError = vi.fn();
    const error = new ApiError(400, 'Ошибка', { sku: ['Такой артикул уже есть.'] });

    const mapped = applyServerErrors<FakeValues>(error, setError, {
      accepts: (path) => path === 'sku',
    });

    expect(mapped).toBe(true);
    expect(setError).toHaveBeenCalledWith('sku', {
      type: 'server',
      message: 'Такой артикул уже есть.',
    });
  });

  it('переводит путь строки списка в нотацию React Hook Form', () => {
    const setError = vi.fn();
    const error = new ApiError(400, 'Ошибка', { 'lines.0.quantity': ['Мало товара.'] });

    applyServerErrors<FakeValues>(error, setError, {
      accepts: (path) => /^lines\.\d+\.quantity$/.test(path),
    });

    expect(setError).toHaveBeenCalledWith('lines[0].quantity', {
      type: 'server',
      message: 'Мало товара.',
    });
  });

  it('когда ни одно поле не подошло, показывает общую ошибку формы', () => {
    const setError = vi.fn();
    const error = new ApiError(400, 'Товара не хватает на складе.');

    const mapped = applyServerErrors<FakeValues>(error, setError, { accepts: () => false });

    expect(mapped).toBe(false);
    expect(setError).toHaveBeenCalledWith('root', {
      type: 'server',
      message: 'Товара не хватает на складе.',
    });
  });
});
