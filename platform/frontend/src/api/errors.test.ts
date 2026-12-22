/**
 * Разбор ошибок DRF (Ф5).
 *
 * Проверяются все три формы ответа, которые встречаются в API платформы:
 * `detail`, ошибки полей и вложенные ошибки строк списка.
 */
import { describe, expect, it } from 'vitest';

import { ApiError, FORM_ERROR_KEY, parseErrorBody, toApiError } from '../api/errors';

describe('parseErrorBody', () => {
  it('берёт текст из detail — так объясняются бизнес-правила', () => {
    const error = parseErrorBody(400, { detail: 'Не хватает товара: нужно 15, доступно 10.' });

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.message).toBe('Не хватает товара: нужно 15, доступно 10.');
    // Текст бизнес-правила не привязан к полю — форма покажет его над кнопкой.
    expect(error.fieldError('quantity')).toBeUndefined();
  });

  it('раскладывает ошибки полей и переводит их в пути формы', () => {
    const error = parseErrorBody(400, {
      quantity: ['Количество должно быть больше нуля.'],
      cell: ['Ячейка не активна.'],
    });

    expect(error.fieldErrors.quantity).toEqual(['Количество должно быть больше нуля.']);
    expect(error.fieldError('cell')).toBe('Ячейка не активна.');
  });

  it('разворачивает вложенные строки списка в пути вида lines.0.quantity', () => {
    const error = parseErrorBody(400, {
      lines: [{ quantity: ['Укажите количество.'], product: ['Товар не найден.'] }],
    });

    expect(error.fieldErrors['lines.0.quantity']).toEqual(['Укажите количество.']);
    expect(error.fieldErrors['lines.0.product']).toEqual(['Товар не найден.']);
  });

  it('складывает объект по индексам строк, если DRF вернул словарь', () => {
    const error = parseErrorBody(400, { lines: { 1: { product: ['Товар не найден.'] } } });

    expect(error.fieldErrors['lines.1.product']).toEqual(['Товар не найден.']);
  });

  it('для ответа без detail и полей даёт понятный текст по коду', () => {
    expect(parseErrorBody(403, null).message).toContain('прав');
    expect(parseErrorBody(404, null).message).toContain('не найден');
    expect(parseErrorBody(500, null).message).toContain('Сервер');
    expect(parseErrorBody(403, null).isForbidden).toBe(true);
    expect(parseErrorBody(404, null).isNotFound).toBe(true);
  });

  it('массив строк без поля становится общей ошибкой формы', () => {
    const error = parseErrorBody(400, { non_field_errors: ['Документ без строк создать нельзя.'] });

    expect(error.fieldErrors[FORM_ERROR_KEY]).toEqual(['Документ без строк создать нельзя.']);
    expect(error.message).toBe('Документ без строк создать нельзя.');
  });
});

describe('toApiError', () => {
  it('возвращает ту же ошибку, если она уже ApiError', () => {
    const original = new ApiError(400, 'Отказ');
    expect(toApiError(original)).toBe(original);
  });

  it('оборачивает обычную ошибку, не теряя текст', () => {
    const error = toApiError(new Error('Сеть недоступна'));
    expect(error.status).toBe(0);
    expect(error.message).toBe('Сеть недоступна');
  });
});
