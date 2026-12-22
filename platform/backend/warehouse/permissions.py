"""Права доступа к API склада.

Принцип «запрещено всё, что явно не разрешено»: глобально в настройках стоит
`IsAuthenticated`, а каждый вьюсет объявляет свои классы прав явно. Роли — это
группы Django, поэтому проверка идёт по группам, а не по полю в модели.
"""

from rest_framework.permissions import SAFE_METHODS, BasePermission

from .workflow import ROLES, ROLE_ADMIN, ROLE_LOGIST, ROLE_STOREKEEPER, has_any_role


class HasWarehouseRole(BasePermission):
    """Пользователь вообще допущен к складу: он кладовщик, логист или администратор."""

    message = "Доступ к складу есть только у кладовщика, логиста и администратора."

    def has_permission(self, request, view) -> bool:
        return has_any_role(request.user, *ROLES)


class IsStorekeeperOrAdmin(BasePermission):
    """Ведение документов и справочников: кладовщик и администратор."""

    message = "Действие доступно кладовщику и администратору."

    def has_permission(self, request, view) -> bool:
        return has_any_role(request.user, ROLE_STOREKEEPER, ROLE_ADMIN)


class IsLogistOrAdmin(BasePermission):
    """Отмена документов и инвентаризаций: логист и администратор."""

    message = "Действие доступно логисту и администратору."

    def has_permission(self, request, view) -> bool:
        return has_any_role(request.user, ROLE_LOGIST, ROLE_ADMIN)


class ReadOnlyOrStorekeeper(BasePermission):
    """Читают все роли склада, меняют справочники только кладовщик и администратор."""

    message = "Изменять справочники может кладовщик или администратор."

    def has_permission(self, request, view) -> bool:
        if request.method in SAFE_METHODS:
            return has_any_role(request.user, *ROLES)
        return has_any_role(request.user, ROLE_STOREKEEPER, ROLE_ADMIN)
