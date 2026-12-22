import { useEffect, useState } from 'react';

/**
 * Значение с задержкой — для поиска в списках (Ф6).
 *
 * Пока пользователь печатает, адрес не меняется: запрос уходит один раз после
 * паузы. Задержка вынесена в отдельный хук, чтобы её поведение проверялось
 * тестом без реального ввода в браузере.
 */
export function useDebouncedValue<T>(value: T, delayMs = 400): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
