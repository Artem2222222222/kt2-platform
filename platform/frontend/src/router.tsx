/**
 * Маршруты приложения (Ф3, Ф7).
 *
 * Три раздела — по одному на роль варианта. Разделы ролей подключаются лениво:
 * код страниц логиста не попадает в бандл кладовщика. Права проверяются в
 * загрузчиках (`requireRoles`), поэтому чужой раздел не успевает отрисоваться,
 * а данные закрытых разделов не запрашиваются.
 *
 * Обратите внимание на порядок детей раздела: `documents/new` объявлен раньше
 * `documents/:id`, иначе «new» было бы принято за идентификатор.
 */
import { createBrowserRouter, redirect, type RouteObject } from 'react-router';

import { ROLE } from './api/roles';
import { requireAuth, requireRoles } from './auth/guards';
import { homePathForRoles } from './auth/homePath';
import { RouteErrorBoundary } from './components/RouteErrorBoundary';
import {
  ADMIN_BASE,
  AdminLayout,
  LOGIST_BASE,
  LogistLayout,
  STOREKEEPER_BASE,
  StorekeeperLayout,
} from './layouts/RoleLayouts';
import { RootLayout, rootLoader } from './layouts/RootLayout';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { NotFoundPage } from './pages/NotFoundPage';

// --------------------------------------------------------------------------- //
// Разделы: каждый — отдельный чанк, загружается при первом заходе
// --------------------------------------------------------------------------- //

const dashboardRoute: RouteObject = {
  index: true,
  lazy: async () => {
    const module = await import('./pages/DashboardPage');
    return { Component: module.DashboardPage, loader: module.dashboardLoader };
  },
};

const documentListRoute: RouteObject = {
  path: 'documents',
  lazy: async () => {
    const module = await import('./features/documents/DocumentListPage');
    return { Component: module.DocumentListPage, loader: module.documentListLoader };
  },
};

const documentCreateRoute: RouteObject = {
  path: 'documents/new',
  lazy: async () => {
    const module = await import('./features/documents/DocumentCreatePage');
    return { Component: module.DocumentCreatePage, loader: module.documentCreateLoader };
  },
};

const documentDetailRoute: RouteObject = {
  path: 'documents/:id',
  lazy: async () => {
    const module = await import('./features/documents/DocumentDetailPage');
    return { Component: module.DocumentDetailPage, loader: module.documentDetailLoader };
  },
};

const pickCellsRoute: RouteObject = {
  path: 'pick-cells',
  lazy: async () => {
    const module = await import('./features/documents/PickCellsPage');
    return { Component: module.PickCellsPage };
  },
};

const stockRoute: RouteObject = {
  path: 'stock',
  lazy: async () => {
    const module = await import('./features/stock/StockListPage');
    return { Component: module.StockListPage, loader: module.stockListLoader };
  },
};

const movementListRoute: RouteObject = {
  path: 'movements',
  lazy: async () => {
    const module = await import('./features/movements/MovementListPage');
    return { Component: module.MovementListPage, loader: module.movementListLoader };
  },
};

const inventoryListRoute: RouteObject = {
  path: 'inventories',
  lazy: async () => {
    const module = await import('./features/inventories/InventoryListPage');
    return { Component: module.InventoryListPage, loader: module.inventoryListLoader };
  },
};

const inventoryDetailRoute: RouteObject = {
  path: 'inventories/:id',
  lazy: async () => {
    const module = await import('./features/inventories/InventoryDetailPage');
    return { Component: module.InventoryDetailPage, loader: module.inventoryDetailLoader };
  },
};

const productListRoute: RouteObject = {
  path: 'products',
  lazy: async () => {
    const module = await import('./features/catalogs/ProductListPage');
    return { Component: module.ProductListPage, loader: module.productListLoader };
  },
};

const cellListRoute: RouteObject = {
  path: 'cells',
  lazy: async () => {
    const module = await import('./features/catalogs/CellListPage');
    return { Component: module.CellListPage, loader: module.cellListLoader };
  },
};

const employeeListRoute: RouteObject = {
  path: 'employees',
  lazy: async () => {
    const module = await import('./features/employees/EmployeeListPage');
    return { Component: module.EmployeeListPage, loader: module.employeeListLoader };
  },
};

/** Журнал действий (расширение Р9): только в разделе администратора. */
const auditListRoute: RouteObject = {
  path: 'audit',
  lazy: async () => {
    const module = await import('./features/audit/AuditListPage');
    return { Component: module.AuditListPage, loader: module.auditListLoader };
  },
};

/** Разделы кладовщика: документы, инвентаризация, остатки и справочники. */
export const storekeeperRoutes: RouteObject[] = [
  dashboardRoute,
  documentListRoute,
  documentCreateRoute,
  documentDetailRoute,
  inventoryListRoute,
  inventoryDetailRoute,
  stockRoute,
  productListRoute,
  cellListRoute,
];

/** Разделы логиста: документы (отмена), подбор ячеек, движения, остатки. */
export const logistRoutes: RouteObject[] = [
  dashboardRoute,
  documentListRoute,
  documentDetailRoute,
  pickCellsRoute,
  movementListRoute,
  inventoryListRoute,
  inventoryDetailRoute,
  stockRoute,
];

/** У администратора есть всё: он может и провести, и отменить, и вести справочники. */
export const adminRoutes: RouteObject[] = [
  ...storekeeperRoutes,
  pickCellsRoute,
  movementListRoute,
  employeeListRoute,
  auditListRoute,
];

export const routes: RouteObject[] = [
  {
    path: '/login',
    lazy: async () => {
      const module = await import('./pages/LoginPage');
      return { Component: module.LoginPage, loader: module.loginLoader };
    },
    ErrorBoundary: RouteErrorBoundary,
  },
  {
    // «Нет доступа» живёт вне защищённого каркаса: сюда попадают и те, у кого
    // нет ни одной роли склада, а такой пользователь не должен видеть меню.
    path: '/forbidden',
    Component: ForbiddenPage,
    ErrorBoundary: RouteErrorBoundary,
  },
  {
    path: '/',
    id: 'root',
    loader: rootLoader,
    Component: RootLayout,
    ErrorBoundary: RouteErrorBoundary,
    children: [
      {
        index: true,
        loader: async ({ request }) => {
          const user = await requireAuth(request);
          return redirect(homePathForRoles(user.roles));
        },
      },
      {
        // Префиксы берём из констант: адрес раздела не должен быть «зашит» дважды,
        // иначе переименование раздела администратора обходит одну из записей.
        path: STOREKEEPER_BASE.slice(1),
        loader: ({ request }) => requireRoles(request, [ROLE.storekeeper, ROLE.admin]),
        Component: StorekeeperLayout,
        ErrorBoundary: RouteErrorBoundary,
        children: storekeeperRoutes,
      },
      {
        path: LOGIST_BASE.slice(1),
        loader: ({ request }) => requireRoles(request, [ROLE.logist, ROLE.admin]),
        Component: LogistLayout,
        ErrorBoundary: RouteErrorBoundary,
        children: logistRoutes,
      },
      {
        path: ADMIN_BASE.slice(1),
        loader: ({ request }) => requireRoles(request, [ROLE.admin]),
        Component: AdminLayout,
        ErrorBoundary: RouteErrorBoundary,
        children: adminRoutes,
      },
      { path: '*', Component: NotFoundPage },
    ],
  },
];

export const router = createBrowserRouter(routes);
