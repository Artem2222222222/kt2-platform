import { setupServer } from 'msw/node';

import { handlers } from './handlers';

/**
 * Сервер MSW для тестов Vitest.
 *
 * `onUnhandledRequest: 'error'` включён в `setup.ts`: если тест обратится к
 * эндпоинту, для которого нет обработчика, тест упадёт — так проще заметить
 * незамоканный запрос, чем ловить «пустые» ответы.
 */
export const server = setupServer(...handlers);
