/**
 * Состояние списка в адресе (Ф6) и его преобразование в параметры запроса.
 */
import { describe, expect, it } from 'vitest';

import {
  applyListQueryPatch,
  compactQuery,
  nextOrdering,
  orderingDirection,
  readListQuery,
  toApiQuery,
  type ListQueryOptions,
} from './listQuery';

const options: ListQueryOptions = {
  filters: ['status', 'doc_type'],
  defaultOrdering: '-created_at',
  defaultPageSize: 20,
};

describe('readListQuery', () => {
  it('подставляет значения по умолчанию, когда адрес пуст', () => {
    const state = readListQuery(new URLSearchParams(), options);

    expect(state).toEqual({
      page: 1,
      pageSize: 20,
      search: '',
      ordering: '-created_at',
      filters: {},
    });
  });

  it('читает страницу, поиск, сортировку и только объявленные фильтры', () => {
    const params = new URLSearchParams(
      'page=3&page_size=50&search=бумага&ordering=sku&status=draft&чужой=1',
    );
    const state = readListQuery(params, options);

    expect(state.page).toBe(3);
    expect(state.pageSize).toBe(50);
    expect(state.search).toBe('бумага');
    expect(state.ordering).toBe('sku');
    expect(state.filters).toEqual({ status: 'draft' });
  });

  it('игнорирует нечисловую страницу вместо падения', () => {
    const state = readListQuery(new URLSearchParams('page=abc&page_size=-5'), options);

    expect(state.page).toBe(1);
    expect(state.pageSize).toBe(20);
  });
});

describe('applyListQueryPatch', () => {
  it('убирает значения по умолчанию из адреса, чтобы ссылка была короткой', () => {
    const params = new URLSearchParams('page=2&page_size=50&ordering=sku');

    const next = applyListQueryPatch(params, { page: 1, pageSize: 20, ordering: '-created_at' }, options);

    expect(next.toString()).toBe('');
  });

  it('добавляет фильтр и сохраняет чужие параметры адреса', () => {
    const params = new URLSearchParams('next=/documents');

    const next = applyListQueryPatch(params, { filters: { status: 'posted' } }, options);

    expect(next.get('status')).toBe('posted');
    expect(next.get('next')).toBe('/documents');
  });

  it('одной правкой очищает поиск, фильтры, сортировку и страницу', () => {
    // Так работает кнопка «Сбросить фильтры»: состояние возвращается к исходному
    // за одно обновление адреса, а не за четыре подряд.
    const params = new URLSearchParams('page=3&search=бумага&ordering=sku&status=draft&doc_type=income');

    const next = applyListQueryPatch(
      params,
      {
        search: '',
        ordering: '-created_at',
        page: 1,
        filters: { status: undefined, doc_type: undefined },
      },
      options,
    );

    expect(next.toString()).toBe('');
    expect(readListQuery(next, options)).toEqual({
      page: 1,
      pageSize: 20,
      search: '',
      ordering: '-created_at',
      filters: {},
    });
  });
});

describe('toApiQuery', () => {
  it('выбрасывает пустые значения: два одинаковых отбора дают один ключ кэша', () => {
    const first = toApiQuery({
      page: 1,
      pageSize: 20,
      search: '',
      ordering: '',
      filters: { status: '' },
    });
    const second = toApiQuery({
      page: 1,
      pageSize: 20,
      search: '',
      ordering: '',
      filters: {},
    });

    expect(first).toEqual({ page: 1, page_size: 20 });
    expect(second).toEqual(first);
  });

  it('сохраняет порядок ключей одинаковым независимо от порядка фильтров', () => {
    const first = compactQuery({ b: 1, a: 2 });
    const second = compactQuery({ a: 2, b: 1 });

    expect(Object.keys(first)).toEqual(['a', 'b']);
    expect(first).toEqual(second);
  });
});

describe('сортировка', () => {
  it('переключает направление по клику на тот же столбец', () => {
    expect(nextOrdering('sku', 'sku')).toBe('-sku');
    expect(nextOrdering('-sku', 'sku')).toBe('sku');
    expect(nextOrdering('name', 'sku')).toBe('sku');
  });

  it('сообщает направление сортировки столбца', () => {
    expect(orderingDirection('sku', 'sku')).toBe('asc');
    expect(orderingDirection('-sku', 'sku')).toBe('desc');
    expect(orderingDirection('name', 'sku')).toBe('none');
  });
});
