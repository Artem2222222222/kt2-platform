/**
 * Разбор ошибок DRF в понятную форму.
 *
 * DRF отвечает на 400 по-разному: `{"detail": "..."}` для бизнес-правила,
 * `{"quantity": ["..."]}` для поля сериализатора,
 * `{"lines": {"0": {"quantity": ["..."]}}}` для вложенного списка.
 * Форма на React Hook Form умеет раскладывать ошибки по полям (`setError`),
 * поэтому клиент приводит любой ответ к одному виду: путь поля → список
 * сообщений. Путь пишется в нотации RHF (`lines.0.quantity`).
 */

export const FORM_ERROR_KEY = '_form';

export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string[]>;

  constructor(status: number, message: string, fieldErrors: Record<string, string[]> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }

  /** Первое сообщение по полю или общее сообщение формы. */
  fieldError(field: string): string | undefined {
    const messages = this.fieldErrors[field];
    if (messages && messages.length > 0) return messages[0];
    return this.fieldErrors[FORM_ERROR_KEY]?.[0];
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }
}

function joinPath(prefix: string, key: string): string {
  return prefix.length === 0 ? key : `${prefix}.${key}`;
}

function collect(value: unknown, prefix: string, target: Record<string, string[]>): void {
  if (value === null || value === undefined) return;

  if (typeof value === 'string') {
    const key = prefix.length === 0 ? FORM_ERROR_KEY : prefix;
    target[key] = [...(target[key] ?? []), value];
    return;
  }

  if (Array.isArray(value)) {
    // Массив строк без пути — общая ошибка; массив объектов — ошибки строк списка.
    const onlyStrings = value.every((item) => typeof item === 'string');
    if (prefix.length === 0 || onlyStrings) {
      const key = prefix.length === 0 ? FORM_ERROR_KEY : prefix;
      for (const item of value) {
        if (typeof item === 'string') target[key] = [...(target[key] ?? []), item];
      }
      return;
    }
    value.forEach((item, index) => collect(item, joinPath(prefix, String(index)), target));
    return;
  }

  if (typeof value === 'object') {
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      // DRF складывает ошибки «общего» уровня в non_field_errors: для формы это
      // то же самое, что ошибка без поля.
      const name = key === 'non_field_errors' ? FORM_ERROR_KEY : key;
      collect(nested, joinPath(prefix, name), target);
    }
    return;
  }

  const key = prefix.length === 0 ? FORM_ERROR_KEY : prefix;
  target[key] = [...(target[key] ?? []), String(value)];
}

/** Приводит тело ответа DRF к `ApiError` с сообщением и ошибками по полям. */
export function parseErrorBody(status: number, body: unknown): ApiError {
  const fieldErrors: Record<string, string[]> = {};
  collect(body, '', fieldErrors);

  const detail =
    typeof body === 'object' && body !== null && 'detail' in body
      ? String((body as { detail: unknown }).detail)
      : undefined;

  const message =
    detail ??
    fieldErrors[FORM_ERROR_KEY]?.[0] ??
    Object.values(fieldErrors)[0]?.[0] ??
    defaultMessage(status);

  return new ApiError(status, message, fieldErrors);
}

function defaultMessage(status: number): string {
  if (status === 401) return 'Сессия истекла. Войдите заново.';
  if (status === 403) return 'Недостаточно прав для этого действия.';
  if (status === 404) return 'Объект не найден.';
  if (status >= 500) return 'Сервер не справился с запросом. Попробуйте позже.';
  return `Запрос завершился ошибкой (${status}).`;
}

/** Превращает любую ошибку запроса в `ApiError` — им пользуются формы и списки. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof Error) return new ApiError(0, error.message);
  return new ApiError(0, 'Не удалось выполнить запрос.');
}
