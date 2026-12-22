"""Сервисный слой документов: проведение, подбор ячеек, отмена, откат транзакции.

Здесь проверяется сложная часть варианта: расход подбирает ячейки по возрастанию
остатка, а нехватка товара откатывает всю операцию целиком.
"""

from decimal import Decimal

from django.test import TestCase

from warehouse import services
from warehouse.enums import DocumentStatus, DocumentType, LineDirection, MovementKind
from warehouse.errors import WarehouseError
from warehouse.models import Document, StockItem, StockMovement

from .base import WarehouseTestCase


class PostIncomeTests(WarehouseTestCase, TestCase):
    """Проведение прихода."""

    def make_income(self, lines, number="IN-T-1"):
        return services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number=number,
            lines=lines,
        )

    def test_post_income_increases_stock(self):
        document = self.make_income(
            [{"product": self.product, "cell": self.cell_a, "quantity": Decimal("10")}]
        )
        services.post_document(document, user=self.storekeeper)

        document.refresh_from_db()
        self.assertEqual(document.status, DocumentStatus.POSTED)
        self.assertIsNotNone(document.posted_at)
        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("10"))

    def test_post_income_writes_movement_and_journal(self):
        document = self.make_income(
            [{"product": self.product, "cell": self.cell_a, "quantity": Decimal("4")}]
        )
        services.post_document(document, user=self.storekeeper, comment="Принято")

        movement = StockMovement.objects.get(document=document)
        self.assertEqual(movement.kind, MovementKind.INCOME)
        self.assertEqual(movement.cell_to, self.cell_a)
        self.assertEqual(movement.quantity, Decimal("4"))
        self.assertEqual(movement.created_by, self.storekeeper)

        history = list(document.history.order_by("pk"))
        self.assertEqual(len(history), 2)  # создание + проведение
        self.assertEqual(history[-1].from_status, DocumentStatus.DRAFT)
        self.assertEqual(history[-1].to_status, DocumentStatus.POSTED)
        self.assertEqual(history[-1].comment, "Принято")

    def test_lines_get_direction_from_document_type(self):
        document = self.make_income(
            [{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}]
        )
        self.assertEqual(document.lines.get().direction, LineDirection.IN)

    def test_post_income_without_cell_is_rejected(self):
        document = self.make_income(
            [{"product": self.product, "quantity": Decimal("1")}]
        )
        with self.assertRaises(WarehouseError) as ctx:
            services.post_document(document, user=self.storekeeper)
        self.assertIn("ячейка", str(ctx.exception))
        document.refresh_from_db()
        self.assertEqual(document.status, DocumentStatus.DRAFT)

    def test_post_income_over_capacity_is_rejected(self):
        # Вместимость ячейки A — 100, уже лежит 95.
        self.set_stock(self.product, self.cell_a, "95")
        document = self.make_income(
            [{"product": self.product, "cell": self.cell_a, "quantity": Decimal("10")}]
        )
        with self.assertRaises(WarehouseError) as ctx:
            services.post_document(document, user=self.storekeeper)
        self.assertIn("вмещает", str(ctx.exception))
        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("95"))

    def test_income_into_cell_without_capacity_limit(self):
        document = self.make_income(
            [{"product": self.product, "cell": self.cell_c, "quantity": Decimal("500")}]
        )
        services.post_document(document, user=self.storekeeper)
        self.assertEqual(self.stock_of(self.product, self.cell_c), Decimal("500"))

    def test_post_document_without_lines_is_rejected(self):
        document = Document.objects.create(
            number="IN-EMPTY", doc_type=DocumentType.INCOME, author=self.storekeeper
        )
        with self.assertRaises(WarehouseError) as ctx:
            services.post_document(document, user=self.storekeeper)
        self.assertIn("без строк", str(ctx.exception))

    def test_storekeeper_cannot_post_twice(self):
        document = self.make_income(
            [{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}]
        )
        services.post_document(document, user=self.storekeeper)
        with self.assertRaises(WarehouseError):
            services.post_document(document, user=self.storekeeper)


class PostOutcomeTests(WarehouseTestCase, TestCase):
    """Расход и подбор ячеек — сложная часть варианта."""

    def setUp(self):
        # Остатки специально разные: 3, 7 и 10 — порядок списания виден сразу.
        self.set_stock(self.product, self.cell_a, "3")
        self.set_stock(self.product, self.cell_b, "7")
        self.set_stock(self.product, self.cell_c, "10")

    def make_outcome(self, lines, number="OUT-T-1"):
        return services.create_document(
            doc_type=DocumentType.OUTCOME,
            author=self.storekeeper,
            number=number,
            lines=lines,
        )

    def test_outcome_takes_from_smallest_stock_first(self):
        document = self.make_outcome([{"product": self.product, "quantity": Decimal("8")}])
        services.post_document(document, user=self.storekeeper)

        taken = {
            movement.cell_from.code: movement.quantity
            for movement in StockMovement.objects.filter(document=document)
        }
        # Сначала полностью опустошается ячейка с 3, потом берётся 5 из ячейки с 7.
        self.assertEqual(taken, {"A-01-01": Decimal("3"), "B-02-01": Decimal("5")})
        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("0"))
        self.assertEqual(self.stock_of(self.product, self.cell_b), Decimal("2"))
        self.assertEqual(self.stock_of(self.product, self.cell_c), Decimal("10"))

    def test_outcome_prefers_explicit_cell_but_keeps_order(self):
        document = self.make_outcome(
            [
                {
                    "product": self.product,
                    "cell": self.cell_b,
                    "quantity": Decimal("5"),
                }
            ]
        )
        services.post_document(document, user=self.storekeeper)
        movement = StockMovement.objects.get(document=document)
        self.assertEqual(movement.cell_from, self.cell_b)
        self.assertEqual(movement.quantity, Decimal("5"))

    def test_outcome_insufficient_stock_rolls_back_everything(self):
        document = self.make_outcome([{"product": self.product, "quantity": Decimal("100")}])

        with self.assertRaises(WarehouseError) as ctx:
            services.post_document(document, user=self.storekeeper)
        self.assertIn("Недостаточно товара", str(ctx.exception))

        # Транзакция откатилась целиком: остатки, история и статус не изменились.
        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("3"))
        self.assertEqual(self.stock_of(self.product, self.cell_b), Decimal("7"))
        self.assertEqual(self.stock_of(self.product, self.cell_c), Decimal("10"))
        self.assertFalse(StockMovement.objects.filter(document=document).exists())
        document.refresh_from_db()
        self.assertEqual(document.status, DocumentStatus.DRAFT)

    def test_outcome_rollback_keeps_earlier_lines_when_later_line_fails(self):
        """Откат общий на документ: первая строка уже списана, но тоже вернётся."""
        document = self.make_outcome(
            [
                {"product": self.product, "quantity": Decimal("5")},
                {"product": self.product2, "quantity": Decimal("1")},
            ]
        )
        with self.assertRaises(WarehouseError):
            services.post_document(document, user=self.storekeeper)

        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("3"))
        self.assertEqual(self.stock_of(self.product, self.cell_c), Decimal("10"))
        self.assertFalse(StockMovement.objects.exists())

    def test_outcome_sums_several_lines_of_same_product(self):
        document = self.make_outcome(
            [
                {"product": self.product, "quantity": Decimal("2")},
                {"product": self.product, "quantity": Decimal("2")},
            ]
        )
        services.post_document(document, user=self.storekeeper)
        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("0"))
        self.assertEqual(self.stock_of(self.product, self.cell_b), Decimal("6"))

    def test_outcome_does_not_touch_other_products(self):
        self.set_stock(self.product2, self.cell_a, "4")
        document = self.make_outcome([{"product": self.product, "quantity": Decimal("1")}])
        services.post_document(document, user=self.storekeeper)
        self.assertEqual(self.stock_of(self.product2, self.cell_a), Decimal("4"))

    def test_pick_cells_returns_plan_without_changes(self):
        plan = services.pick_cells(self.product, Decimal("8"))
        self.assertEqual(
            [(item["cell"].code, item["quantity"]) for item in plan],
            [("A-01-01", Decimal("3")), ("B-02-01", Decimal("5"))],
        )
        # Планирование ничего не меняет.
        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("3"))

    def test_pick_cells_rejects_insufficient_stock(self):
        with self.assertRaises(WarehouseError):
            services.pick_cells(self.product, Decimal("21"))

    def test_pick_cells_rejects_non_positive_quantity(self):
        with self.assertRaises(WarehouseError):
            services.pick_cells(self.product, Decimal("0"))


class CancelDocumentTests(WarehouseTestCase, TestCase):
    """Отмена документа и возврат остатков."""

    def test_cancel_draft_changes_nothing(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-C-1",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("5")}],
        )
        services.cancel_document(document, user=self.logist)
        document.refresh_from_db()
        self.assertEqual(document.status, DocumentStatus.CANCELLED)
        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("0"))
        self.assertFalse(StockMovement.objects.exists())

    def test_cancel_posted_income_removes_stock(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-C-2",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("5")}],
        )
        services.post_document(document, user=self.storekeeper)
        services.cancel_document(document, user=self.logist, comment="Накладная отменена")

        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("0"))
        movement = StockMovement.objects.get(kind=MovementKind.CANCEL_INCOME)
        self.assertEqual(movement.cell_from, self.cell_a)
        document.refresh_from_db()
        self.assertEqual(document.status, DocumentStatus.CANCELLED)
        self.assertIsNotNone(document.cancelled_at)

    def test_cancel_income_after_consumption_is_rejected(self):
        income = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-C-3",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("5")}],
        )
        services.post_document(income, user=self.storekeeper)
        outcome = services.create_document(
            doc_type=DocumentType.OUTCOME,
            author=self.storekeeper,
            number="OUT-C-3",
            lines=[{"product": self.product, "quantity": Decimal("5")}],
        )
        services.post_document(outcome, user=self.storekeeper)

        with self.assertRaises(WarehouseError) as ctx:
            services.cancel_document(income, user=self.logist)
        self.assertIn("Нельзя отменить приход", str(ctx.exception))
        income.refresh_from_db()
        self.assertEqual(income.status, DocumentStatus.POSTED)

    def test_cancel_posted_outcome_returns_stock_to_same_cells(self):
        self.set_stock(self.product, self.cell_a, "5")
        self.set_stock(self.product, self.cell_b, "5")
        outcome = services.create_document(
            doc_type=DocumentType.OUTCOME,
            author=self.storekeeper,
            number="OUT-C-4",
            lines=[{"product": self.product, "quantity": Decimal("8")}],
        )
        services.post_document(outcome, user=self.storekeeper)
        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("0"))
        self.assertEqual(self.stock_of(self.product, self.cell_b), Decimal("2"))

        services.cancel_document(outcome, user=self.logist)
        # Возврат идёт ровно в те ячейки, откуда товар ушёл.
        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("5"))
        self.assertEqual(self.stock_of(self.product, self.cell_b), Decimal("5"))
        self.assertEqual(
            StockMovement.objects.filter(kind=MovementKind.CANCEL_OUTCOME).count(), 2
        )

    def test_storekeeper_cannot_cancel(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-C-5",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        with self.assertRaises(WarehouseError) as ctx:
            services.cancel_document(document, user=self.storekeeper)
        self.assertIn("Логист", str(ctx.exception))

    def test_adjustment_document_cannot_be_cancelled(self):
        document = Document.objects.create(
            number="ADJ-C-1",
            doc_type=DocumentType.ADJUSTMENT,
            status=DocumentStatus.POSTED,
            author=self.storekeeper,
        )
        with self.assertRaises(WarehouseError) as ctx:
            services.cancel_document(document, user=self.logist)
        self.assertIn("расхождений", str(ctx.exception))


class CreateDocumentTests(WarehouseTestCase, TestCase):
    """Создание и правка черновиков."""

    def test_number_is_generated_when_blank(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        self.assertTrue(document.number.startswith("IN-"))
        self.assertEqual(document.status, DocumentStatus.DRAFT)

    def test_duplicate_number_is_rejected(self):
        services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-DUP",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        with self.assertRaises(WarehouseError) as ctx:
            services.create_document(
                doc_type=DocumentType.INCOME,
                author=self.storekeeper,
                number="IN-DUP",
                lines=[
                    {"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}
                ],
            )
        self.assertIn("уже существует", str(ctx.exception))

    def test_adjustment_document_cannot_be_created_manually(self):
        with self.assertRaises(WarehouseError):
            services.create_document(
                doc_type=DocumentType.ADJUSTMENT,
                author=self.storekeeper,
                lines=[
                    {"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}
                ],
            )

    def test_empty_document_is_rejected(self):
        with self.assertRaises(WarehouseError):
            services.create_document(
                doc_type=DocumentType.INCOME, author=self.storekeeper, lines=[]
            )

    def test_update_replaces_lines_and_comment(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-U-1",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        services.update_document(
            document,
            lines=[{"product": self.product2, "cell": self.cell_b, "quantity": Decimal("2")}],
            comment="Пересчитали",
        )
        document.refresh_from_db()
        self.assertEqual(document.comment, "Пересчитали")
        line = document.lines.get()
        self.assertEqual(line.product, self.product2)
        self.assertEqual(line.quantity, Decimal("2"))

    def test_update_posted_document_is_rejected(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-U-2",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        services.post_document(document, user=self.storekeeper)
        with self.assertRaises(WarehouseError) as ctx:
            services.update_document(document, comment="поздно")
        self.assertIn("черновике", str(ctx.exception))

    def test_update_without_lines_is_rejected(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-U-3",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        with self.assertRaises(WarehouseError):
            services.update_document(document, lines=[])

    def test_stock_item_is_created_on_first_income(self):
        self.assertFalse(StockItem.objects.exists())
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-U-4",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("2")}],
        )
        services.post_document(document, user=self.storekeeper)
        self.assertEqual(StockItem.objects.count(), 1)
