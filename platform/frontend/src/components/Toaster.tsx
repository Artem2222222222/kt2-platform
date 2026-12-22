/**
 * Всплывающие сообщения о результате действий.
 *
 * Нужны там, где результат не виден на экране: оптимистичное обновление
 * откатилось, документ не удалось провести, инвентаризация завершена.
 * Контейнер объявлен `aria-live="polite"`, поэтому сообщение озвучивается,
 * но не перебивает работу с формой.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { cx } from '../lib/cx';

export type ToastTone = 'info' | 'success' | 'error';

export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

export interface ToastApi {
  push: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const AUTO_DISMISS_MS = 6000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((message: string, tone: ToastTone = 'info') => {
    setToasts((current) => [...current, { id: Date.now() + current.length, message, tone }]);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timers = toasts.map((toast) =>
      setTimeout(() => dismiss(toast.id), AUTO_DISMISS_MS),
    );
    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  }, [toasts, dismiss]);

  const api = useMemo<ToastApi>(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <output className="toasts" aria-live="polite">
        {toasts.map((toast) => (
          <span key={toast.id} className={cx('toast', `toast--${toast.tone}`)}>
            <span>{toast.message}</span>
            <button
              type="button"
              className="toast__close"
              aria-label="Закрыть сообщение"
              onClick={() => dismiss(toast.id)}
            >
              ×
            </button>
          </span>
        ))}
      </output>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast вызван вне ToastProvider');
  return context;
}
