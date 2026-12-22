/**
 * Роли платформы — это группы Django; их имена приходят в `roles` из `/api/auth/me/`.
 *
 * Фронтенд по ним строит меню и защищает маршруты. Это не замена серверным
 * правам: API всё равно вернёт 403 на действие чужой роли, а 404 — на чужой
 * объект. Здесь роли нужны, чтобы пользователь не попадал в разделы, которые
 * ему всё равно закрыты.
 */
export const ROLE = {
  storekeeper: 'Кладовщик',
  logist: 'Логист',
  admin: 'Администратор',
} as const;

export type Role = (typeof ROLE)[keyof typeof ROLE];

export const ALL_ROLES: readonly Role[] = [ROLE.storekeeper, ROLE.logist, ROLE.admin];

const KNOWN_ROLES = new Set<string>(ALL_ROLES);

/** Оставляет только известные платформе роли: неизвестные группы игнорируются. */
export function knownRoles(roles: readonly string[] | undefined): Role[] {
  return (roles ?? []).filter((role): role is Role => KNOWN_ROLES.has(role));
}

/** Есть ли у пользователя хотя бы одна из перечисленных ролей. */
export function hasAnyRole(user: { roles: readonly string[] } | undefined, roles: readonly Role[]) {
  if (!user) return false;
  const own = knownRoles(user.roles);
  return roles.some((role) => own.includes(role));
}

export const ROLE_LABEL: Record<Role, string> = {
  [ROLE.storekeeper]: 'Кладовщик',
  [ROLE.logist]: 'Логист',
  [ROLE.admin]: 'Администратор',
};
