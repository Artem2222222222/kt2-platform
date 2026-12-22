/**
 * Контекст вошедшего пользователя и базовый адрес его раздела.
 *
 * `SessionContext` заполняет корневой каркас из данных загрузчика, поэтому
 * странице не нужно снова спрашивать `/api/auth/me/`. `RolePathContext` хранит
 * префикс раздела (`/storekeeper`, `/logist`, `/administrator`): одни и те же страницы
 * работают во всех трёх разделах, а ссылки внутри них строятся от префикса.
 */
import { createContext, useContext, type ReactNode } from 'react';

import type { UserDto } from '../api/types';

const SessionContext = createContext<UserDto | null>(null);
const RolePathContext = createContext('');

export function SessionProvider({ user, children }: { user: UserDto; children: ReactNode }) {
  return <SessionContext.Provider value={user}>{children}</SessionContext.Provider>;
}

export function RolePathProvider({ basePath, children }: { basePath: string; children: ReactNode }) {
  return <RolePathContext.Provider value={basePath}>{children}</RolePathContext.Provider>;
}

/** Текущий пользователь. Внутри защищённых маршрутов он всегда есть. */
export function useSessionUser(): UserDto {
  const user = useContext(SessionContext);
  if (!user) throw new Error('useSessionUser вызван вне защищённого каркаса');
  return user;
}

/** Префикс текущего раздела: `/storekeeper`, `/logist` или `/administrator`. */
export function useRolePath(): string {
  return useContext(RolePathContext);
}

/** Абсолютный адрес внутри текущего раздела: `useRoleLink('/documents/5')`. */
export function useRoleLink(path: string): string {
  return `${useRolePath()}${path}`;
}
