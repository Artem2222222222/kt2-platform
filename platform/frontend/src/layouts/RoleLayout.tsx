/**
 * Общий каркас раздела: шапка с пользователем, меню роли и содержимое страницы.
 *
 * Меню у каждой роли своё (Ф7) и приходит сюда списком ссылок. На узком экране
 * (360 px) меню сворачивается в выпадающий блок: навигация остаётся доступной
 * с клавиатуры, потому что это обычные ссылки и кнопка, а не наведение мышью.
 */
import { useState, type ReactNode } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';

import { ROLE_LABEL, knownRoles } from '../api/roles';
import { useLogout } from '../api/hooks/useSession';
import { useSessionUser } from '../auth/session';
import { cx } from '../lib/cx';

export interface NavItem {
  to: string;
  label: string;
  /** Точное совпадение адреса: нужно для ссылки на главную раздела. */
  end?: boolean;
}

export interface RoleLayoutProps {
  /** Заголовок раздела: «Кладовщик», «Логист», «Администратор». */
  title: string;
  nav: NavItem[];
  children?: ReactNode;
}

export function RoleLayout({ title, nav }: RoleLayoutProps) {
  const user = useSessionUser();
  const logout = useLogout();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const roles = knownRoles(user.roles);
  const displayName = [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username;

  return (
    <div className="shell">
      <a className="skip-link" href="#content">
        Перейти к содержимому
      </a>

      <header className="shell__header">
        <div className="shell__brand">
          <span className="shell__logo" aria-hidden="true">
            WMS
          </span>
          <span className="shell__title">{title}</span>
        </div>

        <button
          type="button"
          className="button button--ghost shell__menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="role-nav"
          onClick={() => setMenuOpen((open) => !open)}
        >
          Меню
        </button>

        <div className="shell__user">
          <div className="shell__user-text">
            <span className="shell__user-name">{displayName}</span>
            <span className="shell__user-roles">
              {roles.map((role) => ROLE_LABEL[role]).join(', ') || 'без роли'}
            </span>
          </div>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => {
              logout();
              void navigate('/login', { replace: true });
            }}
          >
            Выйти
          </button>
        </div>
      </header>

      <div className="shell__body">
        <nav
          id="role-nav"
          className={cx('shell__nav', menuOpen && 'shell__nav--open')}
          aria-label={`Разделы роли «${title}»`}
        >
          <ul className="nav">
            {nav.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end ?? false}
                  className={({ isActive }) => cx('nav__link', isActive && 'nav__link--active')}
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <main className="shell__content" id="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
