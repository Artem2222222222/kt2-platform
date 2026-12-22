/**
 * Кнопки выгрузки списка (расширение Р4).
 *
 * Файл формирует сервер, кнопка только запрашивает его с текущим отбором и
 * отдаёт браузеру. Пока файл готовится, кнопки заблокированы: повторное нажатие
 * не должно запускать вторую выгрузку.
 */
import { useState } from 'react';

import { downloadFile, type FileQuery } from '../api/download';
import { ApiError } from '../api/errors';

export interface ExportButtonsProps {
  /** Адрес выгрузки, например `/api/documents/export/`. */
  path: string;
  /** Текущий отбор списка: он же уходит в файл. */
  query?: FileQuery;
  fallbackName?: string;
}

type Format = 'csv' | 'xlsx';

export function ExportButtons({ path, query, fallbackName = 'export.csv' }: ExportButtonsProps) {
  const [busy, setBusy] = useState<Format | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(format: Format) {
    setBusy(format);
    setError(null);
    try {
      await downloadFile(
        path,
        { ...query, export: format },
        format === 'xlsx' ? 'export.xlsx' : fallbackName,
      );
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : 'Не удалось выгрузить файл. Попробуйте ещё раз.',
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="export">
      <button
        type="button"
        className="button"
        disabled={busy !== null}
        onClick={() => void run('csv')}
      >
        {busy === 'csv' ? 'Готовим CSV…' : 'Выгрузить CSV'}
      </button>
      <button
        type="button"
        className="button"
        disabled={busy !== null}
        onClick={() => void run('xlsx')}
      >
        {busy === 'xlsx' ? 'Готовим Excel…' : 'Выгрузить Excel'}
      </button>
      {error ? (
        <span className="export__error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
