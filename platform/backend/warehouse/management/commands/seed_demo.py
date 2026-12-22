"""Демонстрационные данные склада.

Команда покрывает все сценарии варианта, чтобы их можно было показать на защите
без ручной подготовки:

* справочники — 8 товаров и 10 ячеек в трёх зонах;
* приход проведённый и приход в черновике;
* расход проведённый (с автоматическим подбором ячеек), расход в черновике
  и расход, проведённый и затем отменённый логистом;
* инвентаризация с расхождением (создаёт документ расхождений) и инвентаризация
  в работе — под ввод фактических количеств;
* по одному пользователю каждой роли.

Повторный запуск не создаёт дублей: всё ищется по естественному ключу
(артикул, код ячейки, номер документа, логин).
"""

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction

from warehouse import services
from warehouse.enums import DocumentType, ProductUnit
from warehouse.models import Document, Inventory, Product, StockItem, WarehouseCell
from warehouse.workflow import ROLE_ADMIN, ROLE_LOGIST, ROLE_STOREKEEPER

User = get_user_model()

#: Демо-пользователи: логин → (роль, пароль, ФИО). Пароли продублированы в README.
DEMO_USERS = {
    "storekeeper": (ROLE_STOREKEEPER, "Sklad-2026!", ("Пётр", "Кладовщиков")),
    "logist": (ROLE_LOGIST, "Logist-2026!", ("Ольга", "Логистова")),
    "admin": (ROLE_ADMIN, "Admin-2026!", ("Администратор", "Склада")),
}

PRODUCTS = [
    ("SKU-1001", "Бумага А4, 500 листов", ProductUnit.PACK, "Офисная бумага 80 г/м²"),
    ("SKU-1002", "Картридж лазерный чёрный", ProductUnit.PIECE, "Совместимый картридж"),
    ("SKU-1003", "Кофе в зёрнах", ProductUnit.KG, "Арабика, средняя обжарка"),
    ("SKU-1004", "Вода питьевая 19 л", ProductUnit.LITER, "Бутыль для кулера"),
    ("SKU-1005", "Перчатки рабочие", ProductUnit.PACK, "Хлопок с латексом, 12 пар"),
    ("SKU-1006", "Кабель UTP cat.6", ProductUnit.PIECE, "Бухта 305 м"),
    ("SKU-1007", "Стеллаж металлический", ProductUnit.PIECE, "4 полки, 2000×1000×400"),
    ("SKU-1008", "Плёнка стрейч", ProductUnit.PACK, "500 мм × 300 м"),
]

CELLS = [
    ("A-01-01", "Зона A — приёмка", Decimal("1000")),
    ("A-01-02", "Зона A — приёмка", Decimal("1000")),
    ("A-01-03", "Зона A — приёмка", Decimal("500")),
    ("A-01-04", "Зона A — приёмка", Decimal("500")),
    ("B-02-01", "Зона B — хранение", Decimal("2000")),
    ("B-02-02", "Зона B — хранение", Decimal("2000")),
    ("B-02-03", "Зона B — хранение", Decimal("2000")),
    ("C-03-01", "Зона C — отгрузка", Decimal("1500")),
    ("C-03-02", "Зона C — отгрузка", Decimal("1500")),
    ("C-03-03", "Зона C — отгрузка", None),
]


class Command(BaseCommand):
    help = "Наполняет базу демонстрационными данными склада (можно запускать повторно)"

    @transaction.atomic
    def handle(self, *args, **options):
        # Группы ролей нужны раньше пользователей: без них некуда положить роль.
        call_command("setup_groups", verbosity=0)
        users = self._create_users()
        products = self._create_products()
        cells = self._create_cells()
        self._create_documents(users, products, cells)
        self._create_inventories(users, products, cells)
        self._report()

    # ------------------------------------------------------------------ #

    def _create_users(self) -> dict[str, User]:
        users: dict[str, User] = {}
        for username, (role, password, (first_name, last_name)) in DEMO_USERS.items():
            user = User.objects.filter(username=username).first()
            if user is None:
                user = User(username=username)
                # Пароль ставим только при создании: повторный запуск не должен
                # затирать пароль, который демонстратор сменил вручную.
                user.set_password(password)
            user.first_name = first_name
            user.last_name = last_name
            user.email = f"{username}@wms.local"
            if username == "admin":
                # Администратору нужна и admin-панель: по методичке она остаётся
                # рабочим местом администратора.
                user.is_staff = True
                user.is_superuser = True
            user.save()
            user.groups.add(Group.objects.get(name=role))
            users[username] = user
        return users

    def _create_products(self) -> dict[str, Product]:
        products: dict[str, Product] = {}
        for sku, name, unit, description in PRODUCTS:
            product, _ = Product.objects.get_or_create(
                sku=sku,
                defaults={"name": name, "unit": unit, "description": description},
            )
            products[sku] = product
        return products

    def _create_cells(self) -> dict[str, WarehouseCell]:
        cells: dict[str, WarehouseCell] = {}
        for code, zone, capacity in CELLS:
            cell, _ = WarehouseCell.objects.get_or_create(
                code=code,
                defaults={"zone": zone, "capacity": capacity},
            )
            cells[code] = cell
        return cells

    def _create_documents(self, users, products, cells) -> None:
        storekeeper = users["storekeeper"]
        logist = users["logist"]

        # 1. Проведённый приход: наполняет склад под остальные сценарии.
        # Два товара кладутся сразу в две ячейки с разными количествами —
        # иначе подбор ячеек при расходе было бы не на чем показать.
        if not Document.objects.filter(number="IN-DEMO-0001").exists():
            document = services.create_document(
                doc_type=DocumentType.INCOME,
                author=storekeeper,
                number="IN-DEMO-0001",
                comment="Первичное наполнение склада",
                lines=[
                    {
                        "product": products["SKU-1001"],
                        "cell": cells["A-01-01"],
                        "quantity": Decimal("30"),
                    },
                    {
                        "product": products["SKU-1001"],
                        "cell": cells["B-02-02"],
                        "quantity": Decimal("10"),
                    },
                    {
                        "product": products["SKU-1002"],
                        "cell": cells["A-01-02"],
                        "quantity": Decimal("12"),
                    },
                    {
                        "product": products["SKU-1003"],
                        "cell": cells["B-02-01"],
                        "quantity": Decimal("20"),
                    },
                    {
                        "product": products["SKU-1003"],
                        "cell": cells["A-01-02"],
                        "quantity": Decimal("5"),
                    },
                    {
                        "product": products["SKU-1004"],
                        "cell": cells["B-02-02"],
                        "quantity": Decimal("30"),
                    },
                    {
                        "product": products["SKU-1005"],
                        "cell": cells["A-01-03"],
                        "quantity": Decimal("60"),
                    },
                    {
                        "product": products["SKU-1006"],
                        "cell": cells["B-02-03"],
                        "quantity": Decimal("8"),
                    },
                    {
                        "product": products["SKU-1007"],
                        "cell": cells["C-03-03"],
                        "quantity": Decimal("6"),
                    },
                    {
                        "product": products["SKU-1008"],
                        "cell": cells["A-01-04"],
                        "quantity": Decimal("18"),
                    },
                ],
            )
            services.post_document(document, user=storekeeper, comment="Принято на склад")

        # 2. Второй приход в черновике: показать, что черновик остатков не меняет.
        if not Document.objects.filter(number="IN-DEMO-0002").exists():
            services.create_document(
                doc_type=DocumentType.INCOME,
                author=storekeeper,
                number="IN-DEMO-0002",
                comment="Ожидается поставка от «Офис-Трейд»",
                lines=[
                    {
                        "product": products["SKU-1001"],
                        "cell": cells["A-01-01"],
                        "quantity": Decimal("20"),
                    },
                    {
                        "product": products["SKU-1003"],
                        "cell": cells["B-02-01"],
                        "quantity": Decimal("10"),
                    },
                ],
            )

        # 3. Проведённый расход: ячейки подбираются автоматически по возрастанию остатка.
        if not Document.objects.filter(number="OUT-DEMO-0001").exists():
            document = services.create_document(
                doc_type=DocumentType.OUTCOME,
                author=storekeeper,
                number="OUT-DEMO-0001",
                comment="Отгрузка в офис на Ленина",
                lines=[
                    {"product": products["SKU-1001"], "quantity": Decimal("15")},
                    {"product": products["SKU-1003"], "quantity": Decimal("7")},
                ],
            )
            services.post_document(document, user=storekeeper, comment="Отгружено")

        # 4. Расход в черновике: ячейки ещё не подобраны.
        if not Document.objects.filter(number="OUT-DEMO-0002").exists():
            services.create_document(
                doc_type=DocumentType.OUTCOME,
                author=storekeeper,
                number="OUT-DEMO-0002",
                comment="Заявка от отдела снабжения",
                lines=[
                    {"product": products["SKU-1005"], "quantity": Decimal("10")},
                ],
            )

        # 5. Проведённый и отменённый расход: показывает возврат остатков.
        if not Document.objects.filter(number="OUT-DEMO-0003").exists():
            document = services.create_document(
                doc_type=DocumentType.OUTCOME,
                author=storekeeper,
                number="OUT-DEMO-0003",
                comment="Отгрузка отменена клиентом",
                lines=[
                    {"product": products["SKU-1004"], "quantity": Decimal("5")},
                ],
            )
            services.post_document(document, user=storekeeper, comment="Отгружено")
            services.cancel_document(
                document, user=logist, comment="Клиент отказался, товар вернулся в ячейку"
            )

    def _create_inventories(self, users, products, cells) -> None:
        storekeeper = users["storekeeper"]

        # 1. Завершённая инвентаризация с расхождением: создаёт документ расхождений.
        if not Inventory.objects.filter(number="INV-DEMO-0001").exists():
            inventory = Inventory.objects.create(
                number="INV-DEMO-0001",
                author=storekeeper,
                comment="Плановая инвентаризация зоны A",
            )
            inventory.cells.set([cells["A-01-01"], cells["A-01-02"], cells["A-01-03"]])
            services.start_inventory(inventory, user=storekeeper)
            lines = list(inventory.lines.order_by("pk"))
            actuals = {}
            if lines:
                # Первая позиция — недостача, вторая — излишек. Так в документе
                # расхождений окажутся строки обоих направлений.
                actuals[lines[0].pk] = max(lines[0].expected_quantity - Decimal("2"), Decimal("0"))
            if len(lines) > 1:
                actuals[lines[1].pk] = lines[1].expected_quantity + Decimal("3")
            services.complete_inventory(
                inventory, user=storekeeper, actuals=actuals, comment="Пересчёт выполнен"
            )

        # 2. Инвентаризация в работе: под ввод фактических количеств в интерфейсе.
        if not Inventory.objects.filter(number="INV-DEMO-0002").exists():
            inventory = Inventory.objects.create(
                number="INV-DEMO-0002",
                author=storekeeper,
                comment="Инвентаризация зоны B",
            )
            inventory.cells.set([cells["B-02-01"], cells["B-02-02"]])
            services.start_inventory(inventory, user=storekeeper)

        # 3. Черновик инвентаризации по всему складу.
        if not Inventory.objects.filter(number="INV-DEMO-0003").exists():
            Inventory.objects.create(
                number="INV-DEMO-0003",
                author=storekeeper,
                comment="Годовая инвентаризация — ещё не начата",
            )

    def _report(self) -> None:
        self.stdout.write(
            self.style.SUCCESS(
                "Демо-данные склада готовы: "
                f"товаров {Product.objects.count()}, "
                f"ячеек {WarehouseCell.objects.count()}, "
                f"остатков {StockItem.objects.filter(quantity__gt=0).count()}, "
                f"документов {Document.objects.count()}, "
                f"инвентаризаций {Inventory.objects.count()}"
            )
        )
        self.stdout.write("Пользователи (логин / пароль / роль):")
        for username, (role, password, _) in DEMO_USERS.items():
            self.stdout.write(f"  {username} / {password} / {role}")
