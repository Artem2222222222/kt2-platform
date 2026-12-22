/**
 * Куда вести пользователя после входа и как называть его раздел.
 *
 * Разделов три — по одному на роль варианта. У администратора в интерфейсе есть
 * все три, поэтому он попадает в свой раздел `/administrator`, а не в первый попавшийся.
 */
import { ROLE, knownRoles } from '../api/roles';

export function homePathForRoles(roles: readonly string[] | undefined): string {
  const own = knownRoles(roles);
  if (own.includes(ROLE.admin)) return '/administrator';
  if (own.includes(ROLE.storekeeper)) return '/storekeeper';
  if (own.includes(ROLE.logist)) return '/logist';
  return '/forbidden';
}
