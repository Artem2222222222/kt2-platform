/**
 * Скачивание файлов с сервера (расширение Р4).
 *
 * Обычная ссылка `<a href="/api/documents/export/">` не подходит: API требует
 * заголовок `Authorization`, а переход по ссылке его не отправляет. Поэтому файл
 * забирается запросом с токеном, а браузеру отдаётся уже готовый Blob —
 * с именем из `Content-Disposition`, которое придумал сервер.
 *
 * Истёкший access обновляется так же, как в клиенте API: один раз, по refresh.
 */
import { API_ORIGIN, isAccessTokenFresh, refreshAccessToken } from './client';
import { ApiError, parseErrorBody } from './errors';
import { clearTokens, readTokens } from './tokens';

export interface DownloadedFile {
  blob: Blob;
  /** Имя файла из заголовка ответа; если сервер его не дал — запасное. */
  filename: string;
}

/** Достаёт имя файла из `Content-Disposition`. */
export function filenameFrom(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const quoted = /filename="?([^";]+)"?/i.exec(header);
  return quoted ? quoted[1] : fallback;
}

export type FileQuery = Record<string, string | number | boolean | undefined>;

/** Собирает адрес файла: пустые параметры в запрос не попадают. */
export function fileUrl(path: string, query: FileQuery = {}): string {
  const url = new URL(`${API_ORIGIN}${path}`, globalThis.location.origin);
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === '') continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

async function requestFile(url: string, access: string | null): Promise<Response> {
  return globalThis.fetch(url, {
    headers: access ? { Authorization: `Bearer ${access}` } : {},
  });
}

/**
 * Забирает файл с сервера.
 *
 * Если access истёк, он обновляется до запроса; на 401 запрос повторяется один
 * раз с новым токеном. Ошибку разбирает тот же код, что и у обычных запросов,
 * поэтому сообщение на экране совпадает с остальными.
 */
export async function fetchFile(path: string, query: FileQuery = {}, fallbackName = 'file'): Promise<DownloadedFile> {
  const url = fileUrl(path, query);
  const tokens = readTokens();
  let access = tokens?.access ?? null;

  if (tokens && !isAccessTokenFresh(tokens.access)) {
    access = await refreshAccessToken();
    if (access === null) clearTokens();
  }

  let response = await requestFile(url, access);
  if (response.status === 401 && tokens?.refresh) {
    const refreshed = await refreshAccessToken();
    if (refreshed !== null) response = await requestFile(url, refreshed);
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw parseErrorBody(response.status, body);
  }

  const disposition = response.headers.get('Content-Disposition');
  return { blob: await response.blob(), filename: filenameFrom(disposition, fallbackName) };
}

/** Отдаёт файл браузеру: тот сохраняет его под именем с сервера. */
export function saveFile(file: DownloadedFile): void {
  const url = URL.createObjectURL(file.blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = file.filename;
    document.body.append(link);
    link.click();
    link.remove();
  } finally {
    // Освобождаем память: файл может быть на несколько мегабайт.
    URL.revokeObjectURL(url);
  }
}

/**
 * Открывает печатную форму в новой вкладке.
 *
 * HTML формирует сервер, но и ему нужен токен, поэтому документ сначала
 * скачивается, а затем показывается как Blob: вкладка получает уже готовую
 * страницу с кнопкой «Печать / сохранить в PDF».
 */
export async function openHtmlInNewTab(path: string): Promise<void> {
  const { blob } = await fetchFile(path);
  const url = URL.createObjectURL(blob);
  const opened = globalThis.open(url, '_blank');
  if (!opened) {
    URL.revokeObjectURL(url);
    throw new ApiError(0, 'Браузер заблокировал новую вкладку. Разрешите всплывающие окна.');
  }
  // Ссылку отзываем не сразу: вкладке нужно время, чтобы забрать документ.
  globalThis.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Скачивает выгрузку и сразу сохраняет её. */
export async function downloadFile(
  path: string,
  query: FileQuery = {},
  fallbackName = 'export.csv',
): Promise<string> {
  const file = await fetchFile(path, query, fallbackName);
  saveFile(file);
  return file.filename;
}
