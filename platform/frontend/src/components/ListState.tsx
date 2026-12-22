/**
 * Три состояния любого списка (Ф6): загрузка, пусто, ошибка с повтором.
 *
 * Заготовка повторяет форму таблицы, поэтому при появлении данных страница
 * не «прыгает». Ошибка всегда даёт кнопку повтора: пользователь не должен
 * перезагружать страницу целиком из-за одного неудачного запроса.
 */
import type { ReactNode } from 'react';

import { toApiError } from '../api/errors';

export interface TableSkeletonProps {
  rows?: number;
  columns: number;
  label?: string;
}

export function TableSkeleton({ rows = 5, columns, label = 'Загрузка данных' }: TableSkeletonProps) {
  return (
    <output className="skeleton" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: rows }, (_, rowIndex) => (
        <span className="skeleton__row" key={rowIndex}>
          {Array.from({ length: columns }, (_, cellIndex) => (
            <span className="skeleton__cell" key={cellIndex} />
          ))}
        </span>
      ))}
    </output>
  );
}

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="state state--empty">
      <p className="state__title">{title}</p>
      {description ? <p className="state__text">{description}</p> : null}
      {action}
    </div>
  );
}

export interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorState({ error, onRetry, retryLabel = 'Повторить' }: ErrorStateProps) {
  const apiError = toApiError(error);

  return (
    <div className="state state--error" role="alert">
      <p className="state__title">Не удалось загрузить данные</p>
      <p className="state__text">{apiError.message}</p>
      {onRetry ? (
        <button type="button" className="button" onClick={onRetry}>
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}
