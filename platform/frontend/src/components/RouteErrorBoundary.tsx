/**
 * Обработчик ошибок маршрутов (Ф3): `ErrorBoundary` у каждого маршрута.
 *
 * Ловит и ошибки загрузчиков, и ошибки отрисовки раздела. Показывает понятный
 * текст и даёт выход: повторить запрос или вернуться в свой раздел — страница
 * не превращается в белый экран.
 */
import { Link, isRouteErrorResponse, useRouteError } from 'react-router';

import { toApiError } from '../api/errors';
import { queryKeys } from '../api/keys';
import { queryClient } from '../api/queryClient';
import type { UserDto } from '../api/types';
import { homePathForRoles } from '../auth/homePath';

export function RouteErrorBoundary() {
  const error = useRouteError();
  const apiError = toApiError(error);
  const title = isRouteErrorResponse(error) ? `Ошибка ${error.status}` : 'Что-то сломалось';
  const user = queryClient.getQueryData<UserDto>(queryKeys.me());

  return (
    <div className="page page--centered">
      <div className="card card--message" role="alert">
        <h1 className="card__title">{title}</h1>
        <p className="state__text">{apiError.message}</p>
        <div className="card__actions">
          <button
            type="button"
            className="button"
            onClick={() => {
              globalThis.location.reload();
            }}
          >
            Повторить
          </button>
          {user ? (
            <Link className="button button--ghost" to={homePathForRoles(user.roles)}>
              В свой раздел
            </Link>
          ) : (
            <Link className="button button--ghost" to="/login">
              Войти заново
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
