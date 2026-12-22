"""Общая основа тестов склада: роли, справочники и вспомогательные методы.

Пользователи и справочники создаются в `setUpTestData`: это один раз на класс,
а не на каждый тест, поэтому прогон заметно короче.
"""

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from rest_framework.test import APIClient

from warehouse.models import Product, StockItem, WarehouseCell
from warehouse.workflow import ROLES, ROLE_ADMIN, ROLE_LOGIST, ROLE_STOREKEEPER

User = get_user_model()

DEFAULT_PASSWORD = "Test-2026!"


class WarehouseTestCase:
    """Миксин с общими данными. Подключается к `django.test.TestCase`."""

    @classmethod
    def setUpTestData(cls):
        cls.groups = {
            name: Group.objects.get_or_create(name=name)[0] for name in ROLES
        }
        cls.storekeeper = cls.make_user("storekeeper", ROLE_STOREKEEPER)
        cls.logist = cls.make_user("logist", ROLE_LOGIST)
        cls.admin = cls.make_user("admin", ROLE_ADMIN)
        # Пользователь без роли платформы: он вошёл, но к складу не допущен.
        cls.outsider = cls.make_user("outsider", None)

        cls.product = Product.objects.create(sku="SKU-1001", name="Бумага А4")
        cls.product2 = Product.objects.create(sku="SKU-1002", name="Картридж")
        cls.cell_a = WarehouseCell.objects.create(
            code="A-01-01", zone="Зона A", capacity=Decimal("100")
        )
        cls.cell_b = WarehouseCell.objects.create(
            code="B-02-01", zone="Зона B", capacity=Decimal("100")
        )
        # Ячейка без ограничения вместимости: capacity = None.
        cls.cell_c = WarehouseCell.objects.create(code="C-03-01", zone="Зона C")

    @classmethod
    def make_user(cls, username: str, role: str | None, *, superuser: bool = False):
        user = User.objects.create_user(
            username=username,
            password=DEFAULT_PASSWORD,
            email=f"{username}@wms.local",
        )
        if superuser:
            user.is_staff = True
            user.is_superuser = True
            user.save(update_fields=["is_staff", "is_superuser"])
        if role:
            user.groups.add(Group.objects.get(name=role))
        return user

    # ------------------------------------------------------------------ #
    # Вспомогательные методы
    # ------------------------------------------------------------------ #

    def api(self, user) -> APIClient:
        """Клиент API, уже прошедший аутентификацию.

        `force_authenticate` подставляет пользователя напрямую и не тратит
        время на подпись JWT. Отдельный тест проверяет и настоящий вход по токену.
        """
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def set_stock(self, product, cell, quantity):
        """Задать остаток товара в ячейке."""
        item, _ = StockItem.objects.get_or_create(product=product, cell=cell)
        item.quantity = Decimal(quantity)
        item.save(update_fields=["quantity"])
        return item

    def stock_of(self, product, cell) -> Decimal:
        """Прочитать остаток товара в ячейке."""
        item = StockItem.objects.filter(product=product, cell=cell).first()
        return item.quantity if item else Decimal("0")
