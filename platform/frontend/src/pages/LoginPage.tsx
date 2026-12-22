/**
 * Форма входа.
 *
 * Загрузчик маршрута не пускает сюда уже вошедшего (Ф3), поэтому форма нужна
 * только затем, чтобы получить пару токенов. Ошибки: отказ 401 приходит общим
 * сообщением, пустые поля ловит схема Zod до отправки. Кнопка блокируется, пока
 * запрос выполняется, — повторный вход не отправится дважды.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, redirect, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';

import { useLogin } from '../api/hooks/useSession';
import { ensureSession } from '../auth/guards';
import { homePathForRoles } from '../auth/homePath';
import { TextField } from '../components/Field';
import { useToast } from '../components/Toaster';
import { applyServerErrors } from '../lib/formErrors';

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Введите логин'),
  password: z.string().min(1, 'Введите пароль'),
});

export type LoginValues = z.infer<typeof loginSchema>;

export async function loginLoader() {
  const user = await ensureSession();
  if (user) throw redirect(homePathForRoles(user.roles));
  return null;
}

/** Разрешает переход только внутрь приложения — открытый редирект недопустим. */
export function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return null;
  return next;
}

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const loginMutation = useLogin();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  });

  const pending = isSubmitting || loginMutation.isPending;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const user = await loginMutation.mutateAsync(values);
      toast.push(`Здравствуйте, ${user.username}!`, 'success');
      void navigate(safeNext(searchParams.get('next')) ?? homePathForRoles(user.roles), {
        replace: true,
      });
    } catch (error) {
      const mapped = applyServerErrors(error, setError, {
        accepts: (path) => path === 'username' || path === 'password',
      });
      if (!mapped) setFormError('Не удалось войти.');
    }
  });

  return (
    <div className="page page--centered">
      <main className="card card--auth">
        <h1 className="card__title">Склад (WMS)</h1>
        <p className="card__text">
          Войдите, чтобы работать с документами, остатками и инвентаризацией.
        </p>

        <form className="form" onSubmit={onSubmit} noValidate>
          <TextField
            id="login-username"
            label="Логин"
            autoComplete="username"
            required
            error={errors.username?.message}
            {...register('username')}
          />
          <TextField
            id="login-password"
            label="Пароль"
            type="password"
            autoComplete="current-password"
            required
            error={errors.password?.message}
            {...register('password')}
          />

          {errors.root ? (
            <p className="form__error" role="alert">
              {errors.root.message}
            </p>
          ) : null}
          {formError ? (
            <p className="form__error" role="alert">
              {formError}
            </p>
          ) : null}

          <button type="submit" className="button button--primary" disabled={pending}>
            {pending ? 'Входим…' : 'Войти'}
          </button>
        </form>

        <p className="card__text card__text--muted">
          Демонстрационные пользователи: <code>storekeeper</code>, <code>logist</code>,{' '}
          <code>admin</code>.
        </p>
        <p className="card__text card__text--muted">
          Нет доступа к складу? <Link to="/forbidden">Почему так бывает</Link>
        </p>
      </main>
    </div>
  );
}
