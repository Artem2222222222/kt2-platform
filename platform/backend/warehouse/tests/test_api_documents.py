"""API документов и инвентаризации: создание, переходы автомата, вложения, сводка."""

from decimal import Decimal

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from django.urls import reverse

from warehouse import services
from warehouse.enums import DocumentStatus, DocumentType, InventoryStatus
from warehouse.models import Document, Inventory, StockMovement
from warehouse.serializers import DocumentWriteSerializer

from .base import WarehouseTestCase


class DocumentApiTests(WarehouseTestCase, TestCase):
    """Документы через API."""

    def payload(self, doc_type=DocumentType.INCOME, quantity="5", cell=None):
        return {
            "doc_type": doc_type,
            "comment": "Через API",
            "lines": [
                {
                    "product": self.product.pk,
                    "cell": (cell or self.cell_a).pk,
                    "quantity": quantity,
                }
            ],
        }

    def test_create_document(self):
        response = self.api(self.storekeeper).post(
            reverse("document-list"), self.payload(), format="json"
        )
        self.assertEqual(response.status_code, 201, response.json())
        body = response.json()
        self.assertEqual(body["status"], DocumentStatus.DRAFT)
        self.assertEqual(body["author"], self.storekeeper.pk)
        self.assertEqual(len(body["lines"]), 1)
        self.assertTrue(body["number"].startswith("IN-"))

    def test_create_adjustment_document_is_rejected(self):
        response = self.api(self.storekeeper).post(
            reverse("document-list"),
            self.payload(doc_type=DocumentType.ADJUSTMENT),
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("doc_type", response.json())

    def test_create_document_without_lines_is_rejected(self):
        response = self.api(self.storekeeper).post(
            reverse("document-list"),
            {"doc_type": DocumentType.INCOME, "lines": []},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_create_document_with_zero_quantity_is_rejected(self):
        response = self.api(self.storekeeper).post(
            reverse("document-list"), self.payload(quantity="0"), format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_post_document_changes_stock(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-A-1",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("5")}],
        )
        response = self.api(self.storekeeper).post(
            reverse("document-post", args=[document.pk]),
            {"comment": "Принято по API"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.json())
        self.assertEqual(response.json()["status"], DocumentStatus.POSTED)
        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("5"))

    def test_post_document_with_insufficient_stock_returns_400(self):
        document = services.create_document(
            doc_type=DocumentType.OUTCOME,
            author=self.storekeeper,
            number="OUT-A-1",
            lines=[{"product": self.product, "quantity": Decimal("100")}],
        )
        response = self.api(self.storekeeper).post(
            reverse("document-post", args=[document.pk]), {}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("Недостаточно товара", response.json()["detail"])
        document.refresh_from_db()
        self.assertEqual(document.status, DocumentStatus.DRAFT)

    def test_cancel_document_returns_stock(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-A-2",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("5")}],
        )
        services.post_document(document, user=self.storekeeper)

        response = self.api(self.logist).post(
            reverse("document-cancel", args=[document.pk]),
            {"comment": "Отмена по API"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.json())
        self.assertEqual(response.json()["status"], DocumentStatus.CANCELLED)
        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("0"))

    def test_invalid_transition_returns_400_with_message(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-A-3",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        services.post_document(document, user=self.storekeeper)
        # Повторное проведение — недопустимый переход.
        response = self.api(self.storekeeper).post(
            reverse("document-post", args=[document.pk]), {}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("нельзя перейти", response.json()["detail"])

    def test_allowed_transitions_depend_on_role(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-A-4",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        url = reverse("document-detail", args=[document.pk])
        self.assertEqual(
            self.api(self.storekeeper).get(url).json()["allowed_transitions"], ["posted"]
        )
        self.assertEqual(self.api(self.logist).get(url).json()["allowed_transitions"], ["cancelled"])
        self.assertEqual(
            sorted(self.api(self.admin).get(url).json()["allowed_transitions"]),
            ["cancelled", "posted"],
        )

    def test_allowed_transitions_are_empty_for_posted_document(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-A-5",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        services.post_document(document, user=self.storekeeper)
        url = reverse("document-detail", args=[document.pk])
        self.assertEqual(
            self.api(self.storekeeper).get(url).json()["allowed_transitions"], []
        )
        self.assertEqual(self.api(self.logist).get(url).json()["allowed_transitions"], ["cancelled"])

    def test_update_draft_document(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-A-6",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        response = self.api(self.storekeeper).patch(
            reverse("document-detail", args=[document.pk]),
            {
                "doc_type": DocumentType.INCOME,
                "comment": "Уточнили",
                "lines": [
                    {
                        "product": self.product2.pk,
                        "cell": self.cell_b.pk,
                        "quantity": "3",
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.json())
        document.refresh_from_db()
        self.assertEqual(document.comment, "Уточнили")
        self.assertEqual(document.lines.get().product, self.product2)

    def test_update_posted_document_returns_400(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-A-7",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        services.post_document(document, user=self.storekeeper)
        response = self.api(self.storekeeper).patch(
            reverse("document-detail", args=[document.pk]),
            {"doc_type": DocumentType.INCOME, "comment": "поздно", "lines": []},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_document_type_cannot_be_changed(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-A-8",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        response = self.api(self.storekeeper).patch(
            reverse("document-detail", args=[document.pk]),
            {
                "doc_type": DocumentType.OUTCOME,
                "lines": [{"product": self.product.pk, "quantity": "1"}],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("doc_type", response.json())

    def test_delete_method_is_not_exposed(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-A-9",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        response = self.api(self.storekeeper).delete(
            reverse("document-detail", args=[document.pk])
        )
        self.assertEqual(response.status_code, 405)

    def test_pick_cells_endpoint_returns_plan(self):
        self.set_stock(self.product, self.cell_a, "3")
        self.set_stock(self.product, self.cell_b, "7")
        response = self.api(self.storekeeper).post(
            reverse("document-pick-cells"),
            {"product": self.product.pk, "quantity": "8"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.json())
        self.assertEqual(
            [(item["cell_code"], item["quantity"]) for item in response.json()],
            [("A-01-01", 3.0), ("B-02-01", 5.0)],
        )

    def test_pick_cells_endpoint_reports_shortage(self):
        response = self.api(self.storekeeper).post(
            reverse("document-pick-cells"),
            {"product": self.product.pk, "quantity": "1"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("Недостаточно", response.json()["detail"])


class AttachmentTests(WarehouseTestCase, TestCase):
    """Загрузка файлов: проверка типа и размера на сервере (Б8).

    Проверяем сериализатор напрямую, а не multipart-запрос: вложенный список
    строк в multipart не выражается, и через HTTP тест проверял бы ограничение
    парсера, а не правило предметной области. Валидация живёт в сериализаторе —
    её и проверяем.
    """

    def payload(self, upload):
        return {
            "doc_type": DocumentType.INCOME,
            "attachment": upload,
            "lines": [
                {"product": self.product.pk, "cell": self.cell_a.pk, "quantity": "1"}
            ],
        }

    def test_valid_attachment_passes_validation(self):
        upload = SimpleUploadedFile(
            "nakladnaya.pdf", b"%PDF-1.4 test", content_type="application/pdf"
        )
        serializer = DocumentWriteSerializer(data=self.payload(upload))
        self.assertTrue(serializer.is_valid(), serializer.errors)

    def test_wrong_extension_is_rejected(self):
        upload = SimpleUploadedFile(
            "virus.exe", b"MZ", content_type="application/octet-stream"
        )
        serializer = DocumentWriteSerializer(data=self.payload(upload))
        self.assertFalse(serializer.is_valid())
        self.assertIn("attachment", serializer.errors)
        self.assertIn("Недопустимый тип файла", str(serializer.errors["attachment"]))

    def test_too_large_attachment_is_rejected(self):
        # Лимит из настроек — 5 МБ, отправляем 6.
        upload = SimpleUploadedFile(
            "big.pdf", b"x" * (6 * 1024 * 1024), content_type="application/pdf"
        )
        serializer = DocumentWriteSerializer(data=self.payload(upload))
        self.assertFalse(serializer.is_valid())
        self.assertIn("attachment", serializer.errors)
        self.assertIn("больше", str(serializer.errors["attachment"]))

    def test_attachment_is_reachable_through_service(self):
        """Сервис принимает вложение и сохраняет его у документа."""
        upload = SimpleUploadedFile(
            "nakladnaya.pdf", b"%PDF-1.4 test", content_type="application/pdf"
        )
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-ATT-1",
            attachment=upload,
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        self.assertIn("nakladnaya", document.attachment.name)


class InventoryApiTests(WarehouseTestCase, TestCase):
    """Инвентаризация через API: полный сценарий варианта."""

    def test_full_inventory_flow(self):
        self.set_stock(self.product, self.cell_a, "10")
        self.set_stock(self.product, self.cell_b, "5")
        client = self.api(self.storekeeper)

        created = client.post(
            reverse("inventory-list"),
            {"comment": "Плановая", "cells": [self.cell_a.pk, self.cell_b.pk]},
            format="json",
        )
        self.assertEqual(created.status_code, 201, created.json())
        inventory_id = created.json()["id"]
        self.assertEqual(created.json()["status"], InventoryStatus.DRAFT)

        started = client.post(reverse("inventory-start", args=[inventory_id]), {}, format="json")
        self.assertEqual(started.status_code, 200, started.json())
        self.assertEqual(started.json()["status"], InventoryStatus.IN_PROGRESS)
        lines = started.json()["lines"]
        self.assertEqual(len(lines), 2)

        line_a = next(item for item in lines if item["cell_code"] == "A-01-01")
        completed = client.post(
            reverse("inventory-complete", args=[inventory_id]),
            {
                "lines": [{"id": line_a["id"], "actual_quantity": "7"}],
                "comment": "Недостача 3",
            },
            format="json",
        )
        self.assertEqual(completed.status_code, 200, completed.json())
        body = completed.json()
        self.assertEqual(body["status"], InventoryStatus.COMPLETED)
        self.assertIsNotNone(body["discrepancy_document"])
        self.assertEqual(self.stock_of(self.product, self.cell_a), Decimal("7"))
        # Вторая позиция не пересчитывалась — осталась как была.
        self.assertEqual(self.stock_of(self.product, self.cell_b), Decimal("5"))

        document = Document.objects.get(pk=body["discrepancy_document"])
        self.assertEqual(document.doc_type, DocumentType.ADJUSTMENT)
        self.assertEqual(document.lines.get().quantity, Decimal("3"))

    def test_inventory_without_discrepancy_has_no_document(self):
        self.set_stock(self.product, self.cell_a, "10")
        client = self.api(self.storekeeper)
        created = client.post(reverse("inventory-list"), {}, format="json").json()
        started = client.post(
            reverse("inventory-start", args=[created["id"]]), {}, format="json"
        ).json()
        line = started["lines"][0]
        completed = client.post(
            reverse("inventory-complete", args=[created["id"]]),
            {"lines": [{"id": line["id"], "actual_quantity": "10"}]},
            format="json",
        ).json()
        self.assertIsNone(completed["discrepancy_document"])
        self.assertFalse(StockMovement.objects.filter(inventory_id=created["id"]).exists())

    def test_add_line_endpoint(self):
        inventory = Inventory.objects.create(number="INV-A-1", author=self.storekeeper)
        services.start_inventory(inventory, user=self.storekeeper)
        response = self.api(self.storekeeper).post(
            reverse("inventory-add-line", args=[inventory.pk]),
            {"product": self.product.pk, "cell": self.cell_c.pk, "actual_quantity": "4"},
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.json())
        self.assertEqual(response.json()["cell_code"], "C-03-01")

    def test_add_duplicate_line_returns_400(self):
        inventory = Inventory.objects.create(number="INV-A-2", author=self.storekeeper)
        services.add_inventory_line(inventory, product=self.product, cell=self.cell_a)
        response = self.api(self.storekeeper).post(
            reverse("inventory-add-line", args=[inventory.pk]),
            {"product": self.product.pk, "cell": self.cell_a.pk},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_complete_draft_inventory_returns_400(self):
        inventory = Inventory.objects.create(number="INV-A-3", author=self.storekeeper)
        response = self.api(self.storekeeper).post(
            reverse("inventory-complete", args=[inventory.pk]), {"lines": []}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("в работе", response.json()["detail"])

    def test_cancel_inventory_via_api(self):
        inventory = Inventory.objects.create(number="INV-A-4", author=self.storekeeper)
        response = self.api(self.logist).post(
            reverse("inventory-cancel", args=[inventory.pk]),
            {"comment": "Не нужна"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], InventoryStatus.CANCELLED)

    def test_duplicate_line_ids_in_request_are_rejected(self):
        self.set_stock(self.product, self.cell_a, "1")
        inventory = Inventory.objects.create(number="INV-A-5", author=self.storekeeper)
        services.start_inventory(inventory, user=self.storekeeper)
        line = inventory.lines.get()
        response = self.api(self.storekeeper).post(
            reverse("inventory-complete", args=[inventory.pk]),
            {
                "lines": [
                    {"id": line.pk, "actual_quantity": "1"},
                    {"id": line.pk, "actual_quantity": "2"},
                ]
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)


class StatsApiTests(WarehouseTestCase, TestCase):
    """Сводка для главного экрана."""

    def test_stats_returns_counts(self):
        self.set_stock(self.product, self.cell_a, "3")
        response = self.api(self.logist).get(reverse("warehouse-stats"))
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["products"], 2)
        self.assertEqual(body["cells"], 3)
        self.assertEqual(body["stock_positions"], 1)

    def test_stats_is_closed_for_user_without_role(self):
        response = self.api(self.outsider).get(reverse("warehouse-stats"))
        self.assertEqual(response.status_code, 403)
