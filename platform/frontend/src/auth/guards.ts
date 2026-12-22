/**
 * Защита маршрутов в загрузчиках (Ф3).
 *
 * Права проверяются до отрисовки страницы, а не внутри компонента: React Router
 * вызывает загрузчик раньше, чем рендерит элемент, поэтому закрытый раздел не
 * успевает мигнуть на экране, а данные не запрашиваются впустую.
 *
 * Неавторизованного отправляем на вход с запоминанием адреса, чужую роль —
 * на страницу «Нет доступа». Сами данные пользователя берутся из общего кэша
 * TanStack Query: загрузчик и компоненты используют один и тот же ответ
 * `/api/auth/me/`.
 */
import { redirect } from 'react-router';

import { fetchCurrentUser } from '../api/endpoints';
import { ApiError } from '../api/errors';
import { queryKeys } from '../api/keys';
import { queryClient } from '../api/queryClient';
import { hasAnyRole, type Role } from '../api/roles';
import { clearTokens, readTokens } from '../api/tokens';
import type { UserDto } from '../api/types';

/** Текущий пользователь или `null`, если сессии нет. */
export async function ensureSession(): Promise<UserDto | null> {
  if (!readTokens()) return null;

  try {
    return await queryClient.ensureQueryData({
      queryKey: queryKeys.me(),
      queryFn: fetchCurrentUser,
    });
  } catch (error) {
    // 401 — access больше не принимается, 403 — пользователь без роли склада.
    if (error instanceof ApiError && (error.isUnauthorized || error.isForbidden)) {
      clearTokens();
      return null;
    }
    throw error;
  }
}

/** Требует вход: иначе перебрасывает на форму входа, запоминая адрес. */
export async function requireAuth(request: Request): Promise<UserDto> {
  const user = await ensureSession();
  if (user) return user;

  const url = new URL(request.url);
  const next = `${url.pathname}${url.search}`;
  const query = next === '/' ? '' : `?next=${encodeURIComponent(next)}`;
  throw redirect(`/login${query}`);
}

/** Требует вход и одну из ролей: чужой раздел отдаёт страницу «Нет доступа». */
export async function requireRoles(request: Request, roles: readonly Role[]): Promise<UserDto> {
  const user = await requireAuth(request);
  if (!hasAnyRole(user, roles)) throw redirect('/forbidden');
  return user;
}
