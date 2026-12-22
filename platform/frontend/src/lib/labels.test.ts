/**
 * Форматирование чисел, дат и подписи статусов: ими пользуются все списки.
 */
import { describe, expect, it } from 'vitest';

import {
  DOCUMENT_STATUS_LABEL,
  DOCUMENT_STATUS_TONE,
  formatDateTime,
  formatQuantity,
  MOVEMENT_KIND_LABEL,
  PRODUCT_UNIT_LABEL,
  TRANSITION_LABEL,
} from './labels';

describe('formatQuantity', () => {
  it('показывает число с разделителем разрядов и без лишних нулей', () => {
    expect(formatQuantity(23)).toBe('23');
    expect(formatQuantity(2.5)).toBe('2,5');
    expect(formatQuantity('1000').replace(/\D/g, '')).toBe('1000');
  });

  it('на пустом значении показывает прочерк', () => {
    expect(formatQuantity(null)).toBe('—');
    expect(formatQuantity(undefined)).toBe('—');
    expect(formatQuantity('не число')).toBe('—');
  });
});

describe('formatDateTime', () => {
  it('форматирует дату в локаль ru-RU', () => {
    expect(formatDateTime('2026-12-20T08:30:00Z')).toMatch(/\d{2}\.\d{2}\.\d{4}/);
  });

  it('на пустой и неверной дате показывает прочерк', () => {
    expect(formatDateTime(null)).toBe('—');
    expect(formatDateTime('когда-то')).toBe('—');
  });
});

describe('словари подписей', () => {
  it('содержит подпись и тон для каждого статуса документа', () => {
    expect(DOCUMENT_STATUS_LABEL.draft).toBe('Черновик');
    expect(DOCUMENT_STATUS_LABEL.posted).toBe('Проведён');
    expect(DOCUMENT_STATUS_LABEL.cancelled).toBe('Отменён');
    expect(DOCUMENT_STATUS_TONE.posted).toBe('success');
    expect(TRANSITION_LABEL.posted).toBe('Провести');
    expect(TRANSITION_LABEL.cancelled).toBe('Отменить');
  });

  it('переводит единицы измерения и причины движения', () => {
    expect(PRODUCT_UNIT_LABEL.piece).toBe('шт');
    expect(MOVEMENT_KIND_LABEL.cancel_outcome).toContain('Отмена');
  });
});
