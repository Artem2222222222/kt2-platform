"""Модели и ограничения базы.

Часть проверок намеренно идёт через `IntegrityError`: смысл ограничения в том,
что правило держит база, а не форма. Если убрать ограничение из Meta, тесты
упадут — значит, они действительно его проверяют.
"""

from decimal import Decimal

from django.db import IntegrityError, transaction
from django.test import TestCase

from warehouse.enums import DocumentType
from warehouse.models import (
    Document,
    DocumentLine,
    Inventory,
    InventoryLine,
    Product,
    StockItem,
    StockMovement,
    WarehouseCell,
)

from .base import WarehouseTestCase


class ConstraintTests(WarehouseTestCase, TestCase):
    """Ограничения уровня базы."""

    def test_stock_item_is_unique_per_product_and_cell(self):
        self.set_stock(self.product, self.cell_a, "5")
        with self.assertRaises(IntegrityError), transaction.atomic():
            StockItem.objects.create(
                product=self.product, cell=self.cell_a, quantity=Decimal("1")
            )

    def test_stock_item_quantity_cannot_be_negative(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            StockItem.objects.create(
                product=self.product, cell=self.cell_a, quantity=Decimal("-1")
            )

    def test_document_line_quantity_must_be_positive(self):
        document = Document.objects.create(
            number="IN-1", doc_type=DocumentType.INCOME, author=self.storekeeper
        )
        with self.assertRaises(IntegrityError), transaction.atomic():
            DocumentLine.objects.create(
                document=document,
                product=self.product,
                cell=self.cell_a,
                quantity=Decimal("0"),
            )

    def test_cell_capacity_must_be_positive(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            WarehouseCell.objects.create(code="X-1", zone="X", capacity=Decimal("0"))

    def test_product_sku_cannot_be_blank(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            Product.objects.create(sku="", name="Без артикула")

    def test_movement_quantity_must_be_positive(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            StockMovement.objects.create(
                product=self.product, cell_to=self.cell_a, quantity=Decimal("0")
            )

    def test_movement_must_have_a_side(self):
        """Движение без «откуда» и без «куда» ничего не описывает."""
        with self.assertRaises(IntegrityError), transaction.atomic():
            StockMovement.objects.create(product=self.product, quantity=Decimal("1"))

    def test_inventory_line_position_is_unique(self):
        inventory = Inventory.objects.create(number="INV-1", author=self.storekeeper)
        InventoryLine.objects.create(
            inventory=inventory, product=self.product, cell=self.cell_a
        )
        with self.assertRaises(IntegrityError), transaction.atomic():
            InventoryLine.objects.create(
                inventory=inventory, product=self.product, cell=self.cell_a
            )

    def test_inventory_line_actual_cannot_be_negative(self):
        inventory = Inventory.objects.create(number="INV-2", author=self.storekeeper)
        with self.assertRaises(IntegrityError), transaction.atomic():
            InventoryLine.objects.create(
                inventory=inventory,
                product=self.product,
                cell=self.cell_a,
                actual_quantity=Decimal("-1"),
            )


class ModelBehaviourTests(WarehouseTestCase, TestCase):
    """Свойства и строковые представления моделей."""

    def test_product_total_quantity_sums_cells(self):
        self.set_stock(self.product, self.cell_a, "3")
        self.set_stock(self.product, self.cell_b, "4")
        self.assertEqual(self.product.total_quantity, Decimal("7"))

    def test_cell_used_quantity_sums_products(self):
        self.set_stock(self.product, self.cell_a, "3")
        self.set_stock(self.product2, self.cell_a, "2")
        self.assertEqual(self.cell_a.used_quantity, Decimal("5"))

    def test_document_is_editable_only_in_draft(self):
        document = Document.objects.create(
            number="IN-9", doc_type=DocumentType.INCOME, author=self.storekeeper
        )
        self.assertTrue(document.is_editable)
        document.status = "posted"
        self.assertFalse(document.is_editable)

    def test_inventory_line_difference(self):
        inventory = Inventory.objects.create(number="INV-3", author=self.storekeeper)
        line = InventoryLine.objects.create(
            inventory=inventory,
            product=self.product,
            cell=self.cell_a,
            expected_quantity=Decimal("10"),
        )
        # Пока факт не введён, расхождения нет.
        self.assertEqual(line.difference, Decimal("0"))
        line.actual_quantity = Decimal("7")
        self.assertEqual(line.difference, Decimal("-3"))

    def test_str_representations(self):
        document = Document.objects.create(
            number="IN-10", doc_type=DocumentType.INCOME, author=self.storekeeper
        )
        line = DocumentLine.objects.create(
            document=document,
            product=self.product,
            cell=self.cell_a,
            quantity=Decimal("1"),
        )
        movement = StockMovement.objects.create(
            product=self.product, cell_to=self.cell_a, quantity=Decimal("1")
        )
        self.assertIn("SKU-1001", str(self.product))
        self.assertIn("A-01-01", str(self.cell_a))
        self.assertIn("подбор", str(DocumentLine(product=self.product, quantity=Decimal("1"))))
        self.assertIn("SKU-1001", str(line))
        self.assertIn("IN-10", str(document))
        self.assertIn("SKU-1001", str(movement))
        self.assertIn("A-01-01", str(self.set_stock(self.product, self.cell_a, "1")))
        self.assertIn("INV-3", str(Inventory(number="INV-3")))
        self.assertIn("SKU-1001", str(InventoryLine(product=self.product, cell=self.cell_a)))
