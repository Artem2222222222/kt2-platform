import { Link } from 'react-router';

import { useCurrentUser, useTokens } from '../api/hooks/useSession';
import { homePathForRoles } from '../auth/homePath';

/** Адрес не найден: подсказываем, куда вернуться. */
export function NotFoundPage() {
  const tokens = useTokens();
  const { data: user } = useCurrentUser({ enabled: tokens !== null });
  const home = tokens && user ? homePathForRoles(user.roles) : '/login';

  return (
    <div className="page page--centered">
      <main className="card card--message">
        <h1 className="card__title">Страница не найдена</h1>
        <p className="state__text">Такого адреса в приложении нет.</p>
        <div className="card__actions">
          <Link className="button button--primary" to={home}>
            {tokens ? 'В свой раздел' : 'Войти'}
          </Link>
        </div>
      </main>
    </div>
  );
}
