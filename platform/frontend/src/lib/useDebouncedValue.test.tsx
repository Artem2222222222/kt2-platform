/**
 * Хук задержки: поиск в списке уходит в адрес один раз после паузы (Ф6).
 */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useDebouncedValue } from './useDebouncedValue';

describe('useDebouncedValue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('возвращает новое значение только после задержки', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 400), {
      initialProps: { value: 'бу' },
    });

    expect(result.current).toBe('бу');

    rerender({ value: 'бумага' });
    expect(result.current).toBe('бу');

    act(() => {
      vi.advanceTimersByTime(399);
    });
    expect(result.current).toBe('бу');

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe('бумага');
  });

  it('сбрасывает таймер, пока пользователь продолжает печатать', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 400), {
      initialProps: { value: 'б' },
    });

    rerender({ value: 'бу' });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    rerender({ value: 'бум' });
    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(result.current).toBe('б');

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(result.current).toBe('бум');
  });
});
