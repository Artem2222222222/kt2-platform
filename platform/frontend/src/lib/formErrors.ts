/**
 * Раскладка ошибок сервера по полям формы (Ф5).
 *
 * DRF возвращает 400 телом вида `{"quantity": ["..."]}` для поля,
 * `{"lines": {"0": {"quantity": ["..."]}}}` для строки списка и
 * `{"detail": "..."}` для бизнес-правила. `parseErrorBody` уже привёл это
 * к путям в нотации формы, здесь они уходят в `setError`, а если ни одно поле
 * не подошло — в общую ошибку формы (`root`), которая показывается над кнопкой.
 */
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

import { FORM_ERROR_KEY, toApiError } from '../api/errors';

export interface ApplyServerErrorsOptions {
  /** Разрешён ли путь: защищает от показа ошибки в несуществующем поле. */
  accepts?: (path: string) => boolean;
}

/** `lines.0.quantity` → `lines[0].quantity`: так путь понимает React Hook Form. */
function normalizePath(path: string): string {
  return path.replace(/\.(\d+)(?=\.|$)/g, '[$1]');
}

export function applyServerErrors<TValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TValues>,
  options: ApplyServerErrorsOptions = {},
): boolean {
  const apiError = toApiError(error);
  const accepts = options.accepts ?? (() => false);
  let mapped = false;

  for (const [path, messages] of Object.entries(apiError.fieldErrors)) {
    if (path === FORM_ERROR_KEY || !accepts(path)) continue;
    const message = messages[0];
    if (message === undefined) continue;
    setError(normalizePath(path) as Path<TValues>, { type: 'server', message });
    mapped = true;
  }

  if (!mapped) {
    setError('root', { type: 'server', message: apiError.message });
  }

  return mapped;
}
