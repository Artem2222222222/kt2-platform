/**
 * Печатная форма документа (расширение Р4).
 *
 * Сервер отдаёт готовую HTML-страницу, но и ей нужен токен: обычная ссылка
 * заголовок не отправит, поэтому страница сначала скачивается, а потом
 * открывается в новой вкладке как Blob.
 */
import { useState } from 'react';

import { openHtmlInNewTab } from '../../api/download';
import { ApiError } from '../../api/errors';

export interface PrintDocumentButtonProps {
  documentId: number;
}

export function PrintDocumentButton({ documentId }: PrintDocumentButtonProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      await openHtmlInNewTab(`/api/documents/${documentId}/print/`);
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : 'Не удалось открыть печатную форму.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="export">
      <button type="button" className="button" disabled={busy} onClick={() => void run()}>
        {busy ? 'Готовим форму…' : 'Печать'}
      </button>
      {error ? (
        <span className="export__error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
