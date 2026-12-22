"""Создаёт группы ролей склада и выдаёт им права.

Права в data-миграции создать нельзя: объекты `Permission` появляются только
в обработчике `post_migrate`, который срабатывает после всех миграций. Отдельная
команда проще и прозрачнее — в лабораторной №7 она станет шагом развёртывания
после `migrate`.

Права Django здесь нужны для admin-панели. Сам API роли проверяет по группам
(`warehouse/permissions.py`), а не по отдельным правам: правило «логист отменяет
документы» — это про роль целиком, а не про право `change_document`.
"""

from django.contrib.auth.models import Group, Permission
from django.core.management.base import BaseCommand

from warehouse.workflow import ROLE_ADMIN, ROLE_LOGIST, ROLE_STOREKEEPER

#: Модели склада, у которых есть права в auth_permission.
WAREHOUSE_MODELS = [
    "product",
    "warehousecell",
    "stockitem",
    "document",
    "documentline",
    "documentstatuslog",
    "inventory",
    "inventoryline",
    "stockmovement",
]


def _codes(actions: tuple[str, ...]) -> list[str]:
    return [f"warehouse.{action}_{model}" for model in WAREHOUSE_MODELS for action in actions]


GROUPS: dict[str, list[str]] = {
    # Кладовщик ведёт справочники и документы, но не удаляет историю.
    ROLE_STOREKEEPER: _codes(("view", "add", "change")),
    # Логист смотрит всё и правит документы (отмена проведённого — его решение),
    # но не заводит товары и ячейки.
    ROLE_LOGIST: _codes(("view",)) + ["warehouse.change_document"],
    # Администратор — полный набор по складу плюс справочник сотрудников.
    ROLE_ADMIN: _codes(("view", "add", "change", "delete"))
    + [
        "employees.view_employee",
        "employees.add_employee",
        "employees.change_employee",
        "employees.view_department",
        "employees.add_department",
        "employees.change_department",
        "accounts.view_user",
        "accounts.change_user",
    ],
}


class Command(BaseCommand):
    help = "Создаёт группы ролей склада и выдаёт им права (можно запускать повторно)"

    def handle(self, *args, **options):
        for name, codes in GROUPS.items():
            group, created = Group.objects.get_or_create(name=name)
            permissions = []
            for code in codes:
                app_label, codename = code.split(".")
                permission = Permission.objects.filter(
                    content_type__app_label=app_label, codename=codename
                ).first()
                if permission is None:
                    # Право могло исчезнуть вместе с моделью: не роняем команду,
                    # а сообщаем — иначе развёртывание падало бы на пустом месте.
                    self.stderr.write(f"Право {code} не найдено, пропущено")
                    continue
                permissions.append(permission)
            # set() делает набор прав ровно таким, как в GROUPS: право, убранное
            # из списка, при следующем запуске у группы пропадёт.
            group.permissions.set(permissions)
            state = "создана" if created else "обновлена"
            self.stdout.write(self.style.SUCCESS(f"{name}: {state}, прав {len(permissions)}"))
