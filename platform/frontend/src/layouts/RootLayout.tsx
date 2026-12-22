/**
 * Корневой каркас: проверяет сессию до отрисовки и следит за её исчезновением.
 *
 * Загрузчик требует вход (иначе — редирект на форму входа), а компонент
 * подписан на хранилище токенов: если refresh перестал работать и токены
 * стёрты, пользователь уезжает на вход, а не видит пустые списки с ошибками.
 */
import { Navigate, Outlet, useLoaderData, type LoaderFunctionArgs } from 'react-router';

import { useTokens } from '../api/hooks/useSession';
import { requireAuth } from '../auth/guards';
import { SessionProvider } from '../auth/session';

export async function rootLoader({ request }: LoaderFunctionArgs) {
  const user = await requireAuth(request);
  return { user };
}

export function RootLayout() {
  const { user } = useLoaderData<typeof rootLoader>();
  const tokens = useTokens();

  if (!tokens) return <Navigate to="/login" replace />;

  return (
    <SessionProvider user={user}>
      <Outlet />
    </SessionProvider>
  );
}
