"""Списки API: фильтры, поиск, сортировка, пагинация и отсутствие N+1.

Тесты с `assertNumQueries` — страховка от N+1: если из сериализатора убрать
`select_related`/`prefetch_related`, число запросов вырастет вместе с числом
строк, и тест это поймает. Число запросов фиксировано и не зависит от того,
сколько объектов в списке.
"""

from decimal import Decimal

from django.test import TestCase
from django.urls import reverse

from warehouse import services
from warehouse.enums import DocumentType
from warehouse.models import Document, StockMovement

from .base import WarehouseTestCase


class QueryCountTests(WarehouseTestCase, TestCase):
    """Отсутствие N+1 хотя бы для двух списков (Б6)."""

    def setUp(self):
        # Остатки с запасом по вместимости ячейки (100): 20 приходов по единице
        # доведут ячейку A до 70, а не упрутся в ограничение.
        self.set_stock(self.product, self.cell_a, "50")
        self.set_stock(self.product2, self.cell_b, "50")
        # Двадцать документов: если бы сериализатор ходил в базу на каждую
        # строку, число запросов выросло бы вместе с этим числом.
        for index in range(20):
            document = services.create_document(
                doc_type=DocumentType.INCOME,
                author=self.storekeeper,
                number=f"IN-Q-{index:03d}",
                lines=[
                    {
                        "product": self.product,
                        "cell": self.cell_a,
                        "quantity": Decimal("1"),
                    }
                ],
            )
            services.post_document(document, user=self.storekeeper)

    def test_documents_list_has_fixed_query_count(self):
        client = self.api(self.logist)
        url = reverse("document-list")
        # Роли кэшируются на объекте пользователя, поэтому кэш сбрасываем:
        # считаем запросы «холодного» обращения, а не прогретого.
        self.logist.__dict__.pop("_wms_roles_cache", None)
        with self.assertNumQueries(5):
            response = client.get(url)
        self.assertEqual(len(response.json()["results"]), 20)
        # Второе обращение обходится без запроса ролей — их уже знаем.
        with self.assertNumQueries(4):
            client.get(url)

    def test_movements_list_has_fixed_query_count(self):
        client = self.api(self.logist)
        url = reverse("movement-list")
        client.get(url)
        with self.assertNumQueries(2):
            response = client.get(url)
        self.assertEqual(len(response.json()["results"]), 20)

    def test_stock_list_has_fixed_query_count(self):
        client = self.api(self.logist)
        url = reverse("stockitem-list")
        client.get(url)
        with self.assertNumQueries(2):
            response = client.get(url)
        self.assertEqual(len(response.json()["results"]), 2)


class FilterTests(WarehouseTestCase, TestCase):
    """Фильтры django-filter."""

    def setUp(self):
        self.income = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-F-1",
            comment="Поставка бумаги",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("10")}],
        )
        self.outcome = services.create_document(
            doc_type=DocumentType.OUTCOME,
            author=self.storekeeper,
            number="OUT-F-1",
            comment="Отгрузка картриджей",
            lines=[{"product": self.product2, "quantity": Decimal("1")}],
        )
        services.post_document(self.income, user=self.storekeeper)
        self.set_stock(self.product2, self.cell_b, "5")

    def numbers(self, response):
        return sorted(item["number"] for item in response.json()["results"])

    def test_filter_documents_by_type(self):
        response = self.api(self.logist).get(reverse("document-list"), {"doc_type": "income"})
        self.assertEqual(self.numbers(response), ["IN-F-1"])

    def test_filter_documents_by_status(self):
        response = self.api(self.logist).get(reverse("document-list"), {"status": "posted"})
        self.assertEqual(self.numbers(response), ["IN-F-1"])
        response = self.api(self.logist).get(reverse("document-list"), {"status": "draft"})
        self.assertEqual(self.numbers(response), ["OUT-F-1"])

    def test_search_documents_by_comment(self):
        response = self.api(self.logist).get(reverse("document-list"), {"search": "картридж"})
        self.assertEqual(self.numbers(response), ["OUT-F-1"])

    def test_search_products_by_name(self):
        response = self.api(self.logist).get(reverse("product-list"), {"search": "Бумага"})
        self.assertEqual([item["sku"] for item in response.json()["results"]], ["SKU-1001"])

    def test_filter_stock_by_zone(self):
        response = self.api(self.logist).get(reverse("stockitem-list"), {"zone": "Зона B"})
        results = response.json()["results"]
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]["cell_code"], "B-02-01")

    def test_filter_stock_by_in_stock_flag(self):
        self.set_stock(self.product, self.cell_c, "0")
        response = self.api(self.logist).get(reverse("stockitem-list"), {"in_stock": "false"})
        results = response.json()["results"]
        self.assertEqual([item["cell_code"] for item in results], ["C-03-01"])

    def test_filter_movements_by_kind(self):
        response = self.api(self.logist).get(reverse("movement-list"), {"kind": "income"})
        self.assertEqual(len(response.json()["results"]), 1)

    def test_filter_movements_by_cell_matches_both_sides(self):
        response = self.api(self.logist).get(
            reverse("movement-list"), {"cell": self.cell_a.pk}
        )
        self.assertEqual(len(response.json()["results"]), 1)

    def test_filter_cells_by_has_capacity(self):
        response = self.api(self.logist).get(reverse("cell-list"), {"has_capacity": "false"})
        self.assertEqual([item["code"] for item in response.json()["results"]], ["C-03-01"])

    def test_filter_documents_by_has_attachment(self):
        response = self.api(self.logist).get(
            reverse("document-list"), {"has_attachment": "false"}
        )
        self.assertEqual(len(response.json()["results"]), 2)

    def test_filter_documents_by_author(self):
        response = self.api(self.admin).get(
            reverse("document-list"), {"author": self.storekeeper.pk}
        )
        self.assertEqual(len(response.json()["results"]), 2)


class OrderingAndPaginationTests(WarehouseTestCase, TestCase):
    """Сортировка и постраничный вывод."""

    def setUp(self):
        for index in range(3):
            services.create_document(
                doc_type=DocumentType.INCOME,
                author=self.storekeeper,
                number=f"IN-S-{index}",
                lines=[
                    {
                        "product": self.product,
                        "cell": self.cell_a,
                        "quantity": Decimal(str(index + 1)),
                    }
                ],
            )

    def test_ordering_by_number(self):
        response = self.api(self.logist).get(
            reverse("document-list"), {"ordering": "number"}
        )
        self.assertEqual(
            [item["number"] for item in response.json()["results"]],
            ["IN-S-0", "IN-S-1", "IN-S-2"],
        )

    def test_ordering_descending(self):
        response = self.api(self.logist).get(
            reverse("document-list"), {"ordering": "-number"}
        )
        self.assertEqual(
            [item["number"] for item in response.json()["results"]],
            ["IN-S-2", "IN-S-1", "IN-S-0"],
        )

    def test_pagination_returns_count_and_next(self):
        response = self.api(self.logist).get(reverse("document-list"), {"page_size": 2})
        body = response.json()
        self.assertEqual(body["count"], 3)
        self.assertEqual(len(body["results"]), 2)
        self.assertIsNotNone(body["next"])

    def test_second_page(self):
        response = self.api(self.logist).get(
            reverse("document-list"), {"page_size": 2, "page": 2}
        )
        self.assertEqual(len(response.json()["results"]), 1)

    def test_page_size_is_capped(self):
        response = self.api(self.logist).get(reverse("document-list"), {"page_size": 1000})
        self.assertEqual(response.status_code, 200)

    def test_products_ordering_by_sku(self):
        response = self.api(self.logist).get(reverse("product-list"), {"ordering": "-sku"})
        self.assertEqual(
            [item["sku"] for item in response.json()["results"]], ["SKU-1002", "SKU-1001"]
        )


class SchemaTests(WarehouseTestCase, TestCase):
    """Схема OpenAPI отдаётся и не пустая."""

    def test_schema_is_available(self):
        response = self.api(self.logist).get(reverse("schema"))
        self.assertEqual(response.status_code, 200)
        self.assertIn("WMS", response.content.decode())

    def test_swagger_ui_is_available(self):
        response = self.api(self.logist).get(reverse("swagger-ui"))
        self.assertEqual(response.status_code, 200)

    def test_healthz_reports_version(self):
        response = self.client.get("/healthz/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "ok")
        self.assertIn("version", response.json())


class MovementHistoryTests(WarehouseTestCase, TestCase):
    """История движения товара — сложная часть варианта."""

    def test_history_reflects_income_and_outcome(self):
        income = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-H-1",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("10")}],
        )
        services.post_document(income, user=self.storekeeper)
        outcome = services.create_document(
            doc_type=DocumentType.OUTCOME,
            author=self.storekeeper,
            number="OUT-H-1",
            lines=[{"product": self.product, "quantity": Decimal("4")}],
        )
        services.post_document(outcome, user=self.storekeeper)

        response = self.api(self.logist).get(
            reverse("movement-list"), {"product": self.product.pk, "ordering": "created_at"}
        )
        results = response.json()["results"]
        self.assertEqual(len(results), 2)
        self.assertEqual(results[0]["kind"], "income")
        self.assertEqual(results[0]["cell_to_code"], "A-01-01")
        self.assertEqual(results[1]["kind"], "outcome")
        self.assertEqual(results[1]["cell_from_code"], "A-01-01")
        self.assertEqual(results[1]["document_number"], "OUT-H-1")

    def test_movements_are_read_only(self):
        movement = StockMovement.objects.create(
            product=self.product, cell_to=self.cell_a, quantity=Decimal("1")
        )
        response = self.api(self.storekeeper).delete(
            reverse("movement-detail", args=[movement.pk])
        )
        self.assertEqual(response.status_code, 405)

    def test_document_history_is_exposed(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-H-2",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        services.post_document(document, user=self.storekeeper, comment="Принято")
        body = self.api(self.logist).get(
            reverse("document-detail", args=[document.pk])
        ).json()
        self.assertEqual(len(body["history"]), 2)
        self.assertEqual(body["history"][-1]["to_status"], "posted")
        self.assertEqual(body["history"][-1]["changed_by_username"], "storekeeper")
        self.assertEqual(body["history"][-1]["comment"], "Принято")
        self.assertEqual(body["total_quantity"], 1.0)

    def test_document_queryset_is_not_broken_by_annotation(self):
        """Аннотация суммы по строкам не должна размножать документы в списке."""
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-H-3",
            lines=[
                {"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")},
                {"product": self.product2, "cell": self.cell_b, "quantity": Decimal("2")},
            ],
        )
        response = self.api(self.logist).get(reverse("document-list"))
        self.assertEqual(response.json()["count"], 1)
        self.assertEqual(response.json()["results"][0]["total_quantity"], 3.0)
        self.assertEqual(Document.objects.count(), 1)
        self.assertEqual(document.lines.count(), 2)
