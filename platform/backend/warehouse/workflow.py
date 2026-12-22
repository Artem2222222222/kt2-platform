"""Автомат статусов складского документа — единственное место с правилами переходов.

Здесь же лежат роли платформы: «кто какой переход может выполнить» — это часть
автомата, и держать её отдельно от таблицы переходов значило бы разнести одно
правило по двум файлам.

Роли — это группы Django. Группы создаёт команда `python manage.py setup_groups`,
пользователей раздаёт `python manage.py seed_demo`.
"""

from .enums import DocumentStatus
from .errors import WarehouseError

ROLE_STOREKEEPER = "Кладовщик"
ROLE_LOGIST = "Логист"
ROLE_ADMIN = "Администратор"

#: Все роли платформы. Пользователь без роли не видит API склада вообще.
ROLES: tuple[str, ...] = (ROLE_STOREKEEPER, ROLE_LOGIST, ROLE_ADMIN)

#: Таблица переходов: из статуса → в статус → кто это может.
#:
#: «Черновик → Проведён» — кладовщик: он физически принимает и отгружает товар.
#: «→ Отменён» — логист и администратор: отмена проведённого документа возвращает
#: остатки, это решение уровня планирования, а не рядового исполнителя.
#: «Отменён» — терминальный статус: отменённый документ не возвращают в работу,
#: вместо него создают новый.
TRANSITIONS: dict[str, dict[str, frozenset[str]]] = {
    DocumentStatus.DRAFT: {
        DocumentStatus.POSTED: frozenset({ROLE_STOREKEEPER, ROLE_ADMIN}),
        DocumentStatus.CANCELLED: frozenset({ROLE_LOGIST, ROLE_ADMIN}),
    },
    DocumentStatus.POSTED: {
        DocumentStatus.CANCELLED: frozenset({ROLE_LOGIST, ROLE_ADMIN}),
    },
    DocumentStatus.CANCELLED: {},
}


def user_roles(user) -> set[str]:
    """Роли пользователя. Суперпользователь получает все роли платформы.

    Суперпользователь — это администратор Django; в admin-панели он и так
    всемогущ, поэтому в API он не должен упираться в отсутствие группы.

    Результат кэшируется на объекте пользователя: сериализатор документа
    спрашивает роли для каждой строки списка, и без кэша список из 20 документов
    сделал бы 20 одинаковых запросов к auth_user_groups.
    """
    if not getattr(user, "is_authenticated", False):
        return set()
    if getattr(user, "is_superuser", False):
        return set(ROLES)
    cached = getattr(user, "_wms_roles_cache", None)
    if cached is not None:
        return cached
    # values_list вместо обхода user.groups.all(): не тянет объекты Group.
    roles = set(user.groups.filter(name__in=ROLES).values_list("name", flat=True))
    user._wms_roles_cache = roles
    return roles


def has_any_role(user, *roles: str) -> bool:
    """Есть ли у пользователя хотя бы одна из перечисленных ролей."""
    return bool(user_roles(user) & set(roles))


def allowed_transitions(document, user) -> list[str]:
    """Статусы, в которые этот пользователь может перевести этот документ.

    Именно это значение API отдаёт объекту в поле `allowed_transitions`:
    фронтенд рисует кнопки переходов не по своей копии правил, а по ответу сервера.
    """
    roles = user_roles(user)
    return [
        target
        for target, permitted in TRANSITIONS.get(document.status, {}).items()
        if roles & permitted
    ]


def can_transition(document, target: str, user) -> bool:
    """Разрешён ли конкретный переход конкретному пользователю."""
    return target in allowed_transitions(document, user)


def check_transition(document, target: str, user) -> None:
    """Проверить переход и объяснить отказ человеческим текстом.

    Различаем две причины отказа, потому что реакция пользователя разная:
    недопустимый переход — ошибка сценария (400), нехватка прав — ошибка доступа.
    """
    permitted = TRANSITIONS.get(document.status, {}).get(target)
    if permitted is None:
        raise WarehouseError(
            f"Из статуса «{document.get_status_display()}» нельзя перейти "
            f"в «{DocumentStatus(target).label}»."
        )
    if not (user_roles(user) & permitted):
        raise WarehouseError(
            f"Перевести документ в «{DocumentStatus(target).label}» "
            f"может только: {', '.join(sorted(permitted))}."
        )
