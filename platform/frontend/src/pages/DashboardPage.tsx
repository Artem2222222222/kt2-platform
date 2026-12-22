/**
 * Сводка по складу — главный экран всех трёх ролей.
 *
 * Данные предзагружает загрузчик маршрута (Ф4), поэтому страница рисуется
 * сразу с цифрами. Ниже — сценарии текущей роли: так интерфейс сам объясняет,
 * что роль умеет, и это удобно показывать на защите.
 */
import { Link } from 'react-router';

import { fetchWarehouseStats } from '../api/endpoints';
import { useWarehouseStats } from '../api/hooks/useWarehouse';
import { queryKeys } from '../api/keys';
import { queryClient } from '../api/queryClient';
import { ROLE, hasAnyRole } from '../api/roles';
import { useRoleLink, useSessionUser } from '../auth/session';
import { ErrorState, TableSkeleton } from '../components/ListState';

export async function dashboardLoader() {
  // Предзагрузка: к моменту отрисовки сводка уже в кэше.
  await queryClient.ensureQueryData({
    queryKey: queryKeys.stats(),
    queryFn: fetchWarehouseStats,
  });
  return null;
}

interface DashboardCard {
  label: string;
  value: number;
  hint: string;
  to: string;
}

interface Scenario {
  title: string;
  to: string;
  description: string;
}

export function DashboardPage() {
  const user = useSessionUser();
  const roleLink = useRoleLink('');
  const { data, isPending, isError, error, refetch } = useWarehouseStats();

  const cards: DashboardCard[] = data
    ? [
        { label: 'Товары', value: data.products, hint: 'позиций в справочнике', to: `${roleLink}/products` },
        { label: 'Ячейки', value: data.cells, hint: 'мест хранения', to: `${roleLink}/cells` },
        {
          label: 'Остатки',
          value: data.stock_positions,
          hint: 'непустых позиций',
          to: `${roleLink}/stock`,
        },
        {
          label: 'Черновики документов',
          value: data.documents_draft,
          hint: 'ждут проведения',
          to: `${roleLink}/documents?status=draft`,
        },
        {
          label: 'Проведённые документы',
          value: data.documents_posted,
          hint: 'изменили остатки',
          to: `${roleLink}/documents?status=posted`,
        },
        {
          label: 'Инвентаризации',
          value: data.inventories_open,
          hint: 'не завершены',
          to: `${roleLink}/inventories`,
        },
        {
          label: 'Движения товара',
          value: data.movements,
          hint: 'записей в истории',
          to: `${roleLink}/movements`,
        },
      ]
    : [];

  const scenarios: Scenario[] = [];
  if (hasAnyRole(user, [ROLE.storekeeper])) {
    scenarios.push(
      {
        title: 'Завести черновик прихода или расхода',
        to: `${roleLink}/documents/new`,
        description: 'строки документа, ячейка в строке или автоматический подбор',
      },
      {
        title: 'Провести документ',
        to: `${roleLink}/documents?status=draft`,
        description: 'остатки меняются одной транзакцией, кнопка — из allowed_transitions',
      },
      {
        title: 'Провести инвентаризацию',
        to: `${roleLink}/inventories`,
        description: 'ввод фактических количеств и документ расхождений',
      },
      {
        title: 'Справочники товаров и ячеек',
        to: `${roleLink}/products`,
        description: 'создание и правка позиций склада',
      },
    );
  }
  if (hasAnyRole(user, [ROLE.logist])) {
    scenarios.push(
      {
        title: 'Отменить документ',
        to: `${roleLink}/documents?status=posted`,
        description: 'отмена проведённого возвращает остатки в те же ячейки',
      },
      {
        title: 'Подобрать ячейки под расход',
        to: `${roleLink}/pick-cells`,
        description: 'сначала из ячеек с меньшим остатком, без изменения данных',
      },
      {
        title: 'История движения товара',
        to: `${roleLink}/movements`,
        description: 'кто, когда, откуда, куда и сколько',
      },
    );
  }
  if (hasAnyRole(user, [ROLE.admin])) {
    scenarios.push(
      {
        title: 'Справочник сотрудников',
        to: `${roleLink}/employees`,
        description: 'остался от каркаса платформы, доступен только администратору',
      },
      {
        title: 'Справочники товаров и ячеек',
        to: `${roleLink}/products`,
        description: 'создание и правка позиций склада',
      },
    );
  }

  return (
    <div className="page">
      <h1 className="page__title">Сводка по складу</h1>
      <p className="page__lead">
        Цифры обновляются после каждого действия: проведение документа, отмена и завершение
        инвентаризации сбрасывают кэш сводки.
      </p>

      {isPending ? <TableSkeleton rows={2} columns={4} label="Загрузка сводки" /> : null}
      {isError ? <ErrorState error={error} onRetry={() => void refetch()} /> : null}

      {data ? (
        <ul className="stats">
          {cards.map((card) => (
            <li className="stats__item" key={card.label}>
              <span className="stats__value">{card.value}</span>
              <span className="stats__label">{card.label}</span>
              <span className="stats__hint">{card.hint}</span>
              <Link className="stats__link" to={card.to}>
                Открыть
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {scenarios.length > 0 ? (
        <section className="section" aria-labelledby="scenarios-title">
          <h2 className="section__title" id="scenarios-title">
            Что умеет ваша роль
          </h2>
          <ul className="scenarios">
            {scenarios.map((scenario) => (
              <li className="scenarios__item" key={scenario.title}>
                <Link className="scenarios__link" to={scenario.to}>
                  {scenario.title}
                </Link>
                <span className="scenarios__text">{scenario.description}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
