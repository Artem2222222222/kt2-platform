/**
 * Каркасы трёх ролей варианта (Ф3, Ф7).
 *
 * У каждой роли своё меню и свой префикс адреса, а страницы разделов общие:
 * они лежат в `features/` и подключаются лениво (см. `router.tsx`). Роль в
 * адресе важна не только для красоты: по ней загрузчик маршрута понимает,
 * в какой раздел пускать пользователя, и она же попадает в ссылки внутри
 * страниц через `useRolePath`.
 */
import { RoleLayout, type NavItem } from './RoleLayout';
import { RolePathProvider } from '../auth/session';

export const STOREKEEPER_BASE = '/storekeeper';
export const LOGIST_BASE = '/logist';
/**
 * Раздел администратора живёт на `/administrator`, а не на `/admin`.
 *
 * `/admin/` на стенде проксируется nginx в Django-admin, поэтому SPA-раздел по
 * этому адресу был недостижим: браузер открывал форму входа админки вместо
 * интерфейса платформы. Обнаружено e2e-сценарием, запущенным по стенду.
 */
export const ADMIN_BASE = '/administrator';

function nav(base: string, items: [string, string][]): NavItem[] {
  return items.map(([path, label], index) => ({
    to: `${base}${path}`,
    label,
    end: index === 0,
  }));
}

export const STOREKEEPER_NAV = nav(STOREKEEPER_BASE, [
  ['', 'Сводка'],
  ['/documents', 'Документы'],
  ['/inventories', 'Инвентаризация'],
  ['/stock', 'Остатки'],
  ['/products', 'Товары'],
  ['/cells', 'Ячейки'],
]);

export const LOGIST_NAV = nav(LOGIST_BASE, [
  ['', 'Сводка'],
  ['/documents', 'Документы'],
  ['/pick-cells', 'Подбор ячеек'],
  ['/movements', 'Движения'],
  ['/inventories', 'Инвентаризация'],
  ['/stock', 'Остатки'],
]);

export const ADMIN_NAV = nav(ADMIN_BASE, [
  ['', 'Сводка'],
  ['/documents', 'Документы'],
  ['/pick-cells', 'Подбор ячеек'],
  ['/movements', 'Движения'],
  ['/inventories', 'Инвентаризация'],
  ['/stock', 'Остатки'],
  ['/products', 'Товары'],
  ['/cells', 'Ячейки'],
  ['/employees', 'Сотрудники'],
  // Расширение Р9: журнал действий видит только администратор.
  ['/audit', 'Журнал действий'],
]);

export function StorekeeperLayout() {
  return (
    <RolePathProvider basePath={STOREKEEPER_BASE}>
      <RoleLayout title="Кладовщик" nav={STOREKEEPER_NAV} />
    </RolePathProvider>
  );
}

export function LogistLayout() {
  return (
    <RolePathProvider basePath={LOGIST_BASE}>
      <RoleLayout title="Логист" nav={LOGIST_NAV} />
    </RolePathProvider>
  );
}

export function AdminLayout() {
  return (
    <RolePathProvider basePath={ADMIN_BASE}>
      <RoleLayout title="Администратор" nav={ADMIN_NAV} />
    </RolePathProvider>
  );
}
