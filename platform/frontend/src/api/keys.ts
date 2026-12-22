/**
 * Единая схема ключей запросов TanStack Query (Ф4).
 *
 * Правило одно: `[сущность, вид, параметры]`. Списки и карточки живут в разных
 * ветках, поэтому инвалидация `['documents']` сбрасывает и список, и все
 * открытые карточки, а `['documents', 'detail', 5]` — только одну.
 *
 * Ключи строятся только здесь: если писать ключи по месту, инвалидация после
 * изменения рано или поздно начнёт промахиваться.
 */
export const queryKeys = {
  me: () => ['me'] as const,

  stats: () => ['warehouse', 'stats'] as const,

  products: {
    root: ['products'] as const,
    list: (query: object) => ['products', 'list', query] as const,
    detail: (id: number) => ['products', 'detail', id] as const,
  },

  cells: {
    root: ['cells'] as const,
    list: (query: object) => ['cells', 'list', query] as const,
    detail: (id: number) => ['cells', 'detail', id] as const,
  },

  stock: {
    root: ['stock'] as const,
    list: (query: object) => ['stock', 'list', query] as const,
  },

  movements: {
    root: ['movements'] as const,
    list: (query: object) => ['movements', 'list', query] as const,
  },

  documents: {
    root: ['documents'] as const,
    list: (query: object) => ['documents', 'list', query] as const,
    detail: (id: number) => ['documents', 'detail', id] as const,
    pickCells: (query: object) => ['documents', 'pick-cells', query] as const,
  },

  inventories: {
    root: ['inventories'] as const,
    list: (query: object) => ['inventories', 'list', query] as const,
    detail: (id: number) => ['inventories', 'detail', id] as const,
  },

  employees: {
    root: ['employees'] as const,
    list: (query: object) => ['employees', 'list', query] as const,
    departments: (query: object) => ['departments', 'list', query] as const,
  },

  audit: {
    root: ['audit'] as const,
    list: (query: object) => ['audit', 'list', query] as const,
  },
} as const;
