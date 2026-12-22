/**
 * Страница «Нет доступа» (Ф3).
 *
 * Сюда попадает пользователь, который вошёл, но открыл раздел чужой роли —
 * загрузчик маршрута перенаправляет его сюда. Страница объясняет причину и
 * предлагает перейти в свой раздел, а не оставляет тупик.
 */
import { Link } from 'react-router';

import { useCurrentUser, useTokens } from '../api/hooks/useSession';
import { ROLE_LABEL, knownRoles } from '../api/roles';
import { homePathForRoles } from '../auth/homePath';

export function ForbiddenPage() {
  const tokens = useTokens();
  const { data: user } = useCurrentUser({ enabled: tokens !== null });
  const roles = knownRoles(user?.roles);
  const home = user ? homePathForRoles(user.roles) : '/login';

  return (
    <div className="page page--centered">
      <main className="card card--message">
        <h1 className="card__title">Нет доступа</h1>
        <p className="state__text">
          Раздел принадлежит другой роли. Права проверяет сервер, поэтому обойти эту страницу
          сменой адреса не получится: API ответит 403.
        </p>

        {tokens && roles.length > 0 ? (
          <p className="card__text">
            Ваши роли: <strong>{roles.map((role) => ROLE_LABEL[role]).join(', ')}</strong>
          </p>
        ) : null}

        <div className="card__actions">
          <Link className="button button--primary" to={home}>
            {user ? 'Перейти в свой раздел' : 'Войти'}
          </Link>
        </div>
      </main>
    </div>
  );
}
