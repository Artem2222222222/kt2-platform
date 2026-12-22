"""Инвентаризация: подсчёт факта, документ расхождений и корректировка остатков."""

from decimal import Decimal

from django.test import TestCase

from warehouse import services
from warehouse.enums import DocumentStatus, DocumentType, InventoryStatus, LineDirection
from warehouse.errors import WarehouseError
from warehouse.models import Document, Inventory, InventoryLine, StockMovement

from .base import WarehouseTestCase


class StartInventoryTests(WarehouseTestCase, TestCase):
    """Начало инвентаризации: фиксация учётных количеств."""

    def test_start_snapshots_expected_quantities(self):
        self.set_stock(self.product, self.cell_a, "10")
        self.set_stock(self.product2, self.cell_b, "4")
        inventory = Inventory.objects.create(number="INV-T-1", author=self.storekeeper)

        services.start_inventory(inventory, user=self.storekeeper)

        inventory.refresh_from_db()
        self.assertEqual(inventory.status, InventoryStatus.IN_PROGRESS)
        self.assertIsNotNone(inventory.started_at)
        self.assertEqual(
            sorted(
                (line.cell.code, line.expected_quantity)
                for line in inventory.lines.all()
            ),
            [("A-01-01", Decimal("10")), ("B-02-01", Decimal("4"))],
        )

    def test_start_skips_empty_cells(self):
        self.set_stock(self.product, self.cell_a, "0")
        self.set_stock(self.product, self.cell_b, "3")
        inventory = Inventory.objects.create(number="INV-T-2", author=self.storekeeper)
        services.start_inventory(inventory, user=self.storekeeper)
        self.assertEqual(inventory.lines.count(), 1)
        self.assertEqual(inventory.lines.get().cell, self.cell_b)

    def test_start_limits_scope_to_selected_cells(self):
        self.set_stock(self.product, self.cell_a, "10")
        self.set_stock(self.product, self.cell_b, "4")
        inventory = Inventory.objects.create(number="INV-T-3", author=self.storekeeper)
        inventory.cells.set([self.cell_b])

        services.start_inventory(inventory, user=self.storekeeper)

        self.assertEqual(inventory.lines.count(), 1)
        self.assertEqual(inventory.lines.get().cell, self.cell_b)

    def test_start_twice_is_rejected(self):
        inventory = Inventory.objects.create(number="INV-T-4", author=self.storekeeper)
        services.start_inventory(inventory, user=self.storekeeper)
        with self.assertRaises(WarehouseError) as ctx:
            services.start_inventory(inventory, user=self.storekeeper)
        self.assertIn("черновике", str(ctx.exception))


class CompleteInventoryTests(WarehouseTestCase, TestCase):
    """Завершение инвентаризации: корректировка остатков и документ расхождений."""

    def setUp(self):
        self.set_stock(self.product, self.cell_a, "10")
        self.set_stock(self.product, self.cell_b, "5")
        self.inventory = Inventory.objects.create(number="INV-C-1", author=self.storekeeper)
        services.start_inventory(self.inventory, user=self.storekeeper)
        self.line_a, self.line_b = list(self.inventory.lines.order_by("cell__code"))

    def test_complete_applies_actual_quantities(self):
        services.complete_inventory(
            self.inventory,
            user=self.storekeeper,
            actuals={
                self.line_a.pk: Decimal("7"),
                self.line_b.pk: Decimal("8"),
            },
        )
        self.inventory.refresh_from_db()
        self.assertEqual(self.inventory.status, InventoryStatus.COMPLETED)
        self.assertIsNotNone(self.inventory.completed_at)
        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("7"))
        self.assertEqual(self.stock_of(self.product, self.cell_b), Decimal("8"))

    def test_complete_creates_discrepancy_document(self):
        services.complete_inventory(
            self.inventory,
            user=self.storekeeper,
            actuals={self.line_a.pk: Decimal("7"), self.line_b.pk: Decimal("8")},
            comment="Пересчёт выполнен",
        )
        self.inventory.refresh_from_db()
        document = self.inventory.discrepancy_document
        self.assertIsNotNone(document)
        self.assertEqual(document.doc_type, DocumentType.ADJUSTMENT)
        # Документ расхождений сразу проведён: остатки уже скорректированы.
        self.assertEqual(document.status, DocumentStatus.POSTED)
        self.assertEqual(document.lines.count(), 2)
        directions = {line.direction for line in document.lines.all()}
        self.assertEqual(directions, {LineDirection.IN, LineDirection.OUT})
        self.assertIn("Пересчёт выполнен", self.inventory.comment)

    def test_complete_writes_inventory_movements(self):
        services.complete_inventory(
            self.inventory,
            user=self.storekeeper,
            actuals={self.line_a.pk: Decimal("7"), self.line_b.pk: Decimal("8")},
        )
        movements = StockMovement.objects.filter(inventory=self.inventory)
        self.assertEqual(movements.count(), 2)
        shortage = movements.get(cell_from=self.cell_a)
        self.assertEqual(shortage.quantity, Decimal("3"))
        surplus = movements.get(cell_to=self.cell_b)
        self.assertEqual(surplus.quantity, Decimal("3"))

    def test_complete_without_discrepancies_creates_no_document(self):
        services.complete_inventory(
            self.inventory,
            user=self.storekeeper,
            actuals={
                self.line_a.pk: Decimal("10"),
                self.line_b.pk: Decimal("5"),
            },
        )
        self.inventory.refresh_from_db()
        self.assertIsNone(self.inventory.discrepancy_document)
        self.assertFalse(StockMovement.objects.filter(inventory=self.inventory).exists())
        self.assertEqual(Document.objects.filter(doc_type=DocumentType.ADJUSTMENT).count(), 0)

    def test_lines_missing_from_actuals_are_treated_as_matching(self):
        services.complete_inventory(
            self.inventory, user=self.storekeeper, actuals={self.line_a.pk: Decimal("10")}
        )
        self.inventory.refresh_from_db()
        self.assertIsNone(self.inventory.discrepancy_document)

    def test_complete_writes_actual_and_difference(self):
        services.complete_inventory(
            self.inventory, user=self.storekeeper, actuals={self.line_a.pk: Decimal("7")}
        )
        line = InventoryLine.objects.get(pk=self.line_a.pk)
        self.assertEqual(line.actual_quantity, Decimal("7"))
        self.assertEqual(line.expected_quantity, Decimal("10"))
        self.assertEqual(line.difference, Decimal("-3"))

    def test_complete_creates_stock_row_for_surplus_in_empty_cell(self):
        """Товар нашли там, где его не было учтено: строка остатка создаётся."""
        inventory = Inventory.objects.create(number="INV-C-2", author=self.storekeeper)
        services.start_inventory(inventory, user=self.storekeeper)
        line = services.add_inventory_line(
            inventory, product=self.product, cell=self.cell_c, actual=Decimal("4")
        )
        services.complete_inventory(
            inventory, user=self.storekeeper, actuals={line.pk: Decimal("4")}
        )
        self.assertEqual(self.stock_of(self.product, self.cell_c), Decimal("4"))

    def test_complete_unknown_line_is_rejected(self):
        with self.assertRaises(WarehouseError) as ctx:
            services.complete_inventory(
                self.inventory, user=self.storekeeper, actuals={999999: Decimal("1")}
            )
        self.assertIn("идентификаторами", str(ctx.exception))

    def test_complete_negative_actual_is_rejected(self):
        with self.assertRaises(WarehouseError) as ctx:
            services.complete_inventory(
                self.inventory, user=self.storekeeper, actuals={self.line_a.pk: Decimal("-1")}
            )
        self.assertIn("отрицательным", str(ctx.exception))
        self.inventory.refresh_from_db()
        self.assertEqual(self.inventory.status, InventoryStatus.IN_PROGRESS)

    def test_complete_draft_inventory_is_rejected(self):
        draft = Inventory.objects.create(number="INV-C-3", author=self.storekeeper)
        with self.assertRaises(WarehouseError) as ctx:
            services.complete_inventory(draft, user=self.storekeeper, actuals={})
        self.assertIn("в работе", str(ctx.exception))

    def test_complete_empty_inventory_is_rejected(self):
        empty = Inventory.objects.create(number="INV-C-4", author=self.storekeeper)
        # Ограничиваем область пустой ячейкой: иначе в позиции попали бы
        # остатки, подготовленные в setUp этого класса.
        empty.cells.set([self.cell_c])
        services.start_inventory(empty, user=self.storekeeper)
        with self.assertRaises(WarehouseError) as ctx:
            services.complete_inventory(empty, user=self.storekeeper, actuals={})
        self.assertIn("нет позиций", str(ctx.exception))


class CancelInventoryTests(WarehouseTestCase, TestCase):
    """Отмена инвентаризации."""

    def test_cancel_in_progress_inventory(self):
        self.set_stock(self.product, self.cell_a, "10")
        inventory = Inventory.objects.create(number="INV-X-1", author=self.storekeeper)
        services.start_inventory(inventory, user=self.storekeeper)

        services.cancel_inventory(inventory, user=self.logist, comment="Отменили")

        inventory.refresh_from_db()
        self.assertEqual(inventory.status, InventoryStatus.CANCELLED)
        self.assertIn("Отменили", inventory.comment)
        # Остатки не тронуты: до завершения инвентаризация их не меняла.
        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("10"))

    def test_cancel_completed_inventory_is_rejected(self):
        self.set_stock(self.product, self.cell_a, "10")
        inventory = Inventory.objects.create(number="INV-X-2", author=self.storekeeper)
        services.start_inventory(inventory, user=self.storekeeper)
        services.complete_inventory(inventory, user=self.storekeeper, actuals={})
        with self.assertRaises(WarehouseError) as ctx:
            services.cancel_inventory(inventory, user=self.logist)
        self.assertIn("Завершённую", str(ctx.exception))

    def test_cancel_twice_is_rejected(self):
        inventory = Inventory.objects.create(number="INV-X-3", author=self.storekeeper)
        services.cancel_inventory(inventory, user=self.logist)
        with self.assertRaises(WarehouseError) as ctx:
            services.cancel_inventory(inventory, user=self.logist)
        self.assertIn("уже отменена", str(ctx.exception))


class AddInventoryLineTests(WarehouseTestCase, TestCase):
    """Ручное добавление позиции."""

    def test_add_line_uses_current_stock_as_expected(self):
        self.set_stock(self.product, self.cell_a, "6")
        inventory = Inventory.objects.create(number="INV-A-1", author=self.storekeeper)
        line = services.add_inventory_line(
            inventory, product=self.product, cell=self.cell_a
        )
        self.assertEqual(line.expected_quantity, Decimal("6"))
        self.assertIsNone(line.actual_quantity)

    def test_add_duplicate_line_is_rejected(self):
        inventory = Inventory.objects.create(number="INV-A-2", author=self.storekeeper)
        services.add_inventory_line(inventory, product=self.product, cell=self.cell_a)
        with self.assertRaises(WarehouseError) as ctx:
            services.add_inventory_line(inventory, product=self.product, cell=self.cell_a)
        self.assertIn("уже есть", str(ctx.exception))

    def test_add_line_to_completed_inventory_is_rejected(self):
        inventory = Inventory.objects.create(number="INV-A-3", author=self.storekeeper)
        inventory.status = InventoryStatus.COMPLETED
        inventory.save(update_fields=["status"])
        with self.assertRaises(WarehouseError):
            services.add_inventory_line(inventory, product=self.product, cell=self.cell_a)
