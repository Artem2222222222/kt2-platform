/**
 * Общая подготовка тестов: матчеры jest-dom, перехват сети MSW и очистка
 * состояния между тестами (токены, кэш запросов, localStorage).
 */
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';

import { queryClient } from '../api/queryClient';
import { clearTokens } from '../api/tokens';
import { server } from './msw/server';
import { session } from './msw/handlers';
import { storekeeperUser } from './fixtures';

beforeAll(() => {
  // Незамоканный запрос — ошибка теста: иначе он уйдёт в сеть и вернёт ответ
  // живого стенда разработки, а тест будет падать по непонятной причине.
  server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  server.resetHandlers();
  cleanup();
  queryClient.clear();
  clearTokens();
  globalThis.localStorage?.clear();
  session.user = storekeeperUser;
});

afterAll(() => {
  server.close();
});
