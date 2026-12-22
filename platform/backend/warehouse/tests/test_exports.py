"""Выгрузки (расширение Р4): CSV, XLSX и печатная форма документа.

Проверяется, что файл действительно формируется на сервере, что в него попадает
именно текущий отбор и что права те же, что у списка.
"""

import csv
from decimal import Decimal
from io import BytesIO, StringIO

from django.test import TestCase
from openpyxl import load_workbook
from rest_framework.test import APIClient

from warehouse.enums import DocumentStatus, DocumentType, MovementKind
from warehouse.models import Document, DocumentLine, StockItem, StockMovement
from warehouse.tests.base import WarehouseTestCase
from warehouse.workflow import ROLE_ADMIN

DOCUMENTS_EXPORT = "/api/documents/export/"
XLSX_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


class ExportTestCase(WarehouseTestCase, TestCase):
    """Общие данные: документы двух авторов, остаток и движение."""

    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.exporter = cls.make_user("exporter", ROLE_ADMIN, superuser=True)

        cls.own_document = Document.objects.create(
            number="EXP-OWN-1",
            doc_type=DocumentType.INCOME,
            author=cls.storekeeper,
            comment="Документ кладовщика для выгрузки",
        )
        DocumentLine.objects.create(
            document=cls.own_document,
            product=cls.product,
            cell=cls.cell_a,
            quantity=Decimal("7"),
            direction="in",
        )
        cls.foreign_document = Document.objects.create(
            number="EXP-FOREIGN-1",
            doc_type=DocumentType.OUTCOME,
            author=cls.logist,
            status=DocumentStatus.DRAFT,
        )
        StockItem.objects.update_or_create(
            product=cls.product, cell=cls.cell_a, defaults={"quantity": Decimal("7")}
        )
        StockMovement.objects.create(
            kind=MovementKind.INCOME,
            product=cls.product,
            cell_to=cls.cell_a,
            quantity=Decimal("7"),
            document=cls.own_document,
            created_by=cls.storekeeper,
            comment="Приход для выгрузки",
        )

    def csv_rows(self, response) -> list[list[str]]:
        """Разбирает CSV: BOM отбрасываем, разделитель — точка с запятой."""
        text = response.content.decode("utf-8-sig")
        return list(csv.reader(StringIO(text), delimiter=";"))


class DocumentsExportTests(ExportTestCase):
    """Выгрузка документов."""

    def test_csv_has_bom_header_and_rows(self):
        response = self.api(self.storekeeper).get(DOCUMENTS_EXPORT)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "text/csv; charset=utf-8")
        self.assertIn("documents-", response["Content-Disposition"])
        # BOM нужен Excel, чтобы русский текст не превратился в «кракозябры».
        self.assertTrue(response.content.startswith(b"\xef\xbb\xbf"))
        rows = self.csv_rows(response)
        self.assertEqual(rows[0][0], "Номер")
        self.assertIn("EXP-OWN-1", [row[0] for row in rows[1:]])

    def test_csv_respects_filters(self):
        response = self.api(self.logist).get(DOCUMENTS_EXPORT, {"status": "posted"})

        self.assertEqual(response.status_code, 200)
        numbers = [row[0] for row in self.csv_rows(response)[1:]]
        # В отборе «проведённые» черновиков быть не может.
        self.assertNotIn("EXP-FOREIGN-1", numbers)

    def test_storekeeper_exports_only_own_documents(self):
        own = self.csv_rows(self.api(self.storekeeper).get(DOCUMENTS_EXPORT))
        every = self.csv_rows(self.api(self.logist).get(DOCUMENTS_EXPORT))

        self.assertNotIn("EXP-FOREIGN-1", [row[0] for row in own[1:]])
        self.assertIn("EXP-FOREIGN-1", [row[0] for row in every[1:]])

    def test_xlsx_is_a_real_workbook(self):
        response = self.api(self.storekeeper).get(DOCUMENTS_EXPORT, {"export": "xlsx"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], XLSX_CONTENT_TYPE)
        self.assertIn("documents-", response["Content-Disposition"])

        workbook = load_workbook(BytesIO(response.content))
        sheet = workbook.active
        self.assertEqual(sheet.title, "Документы")
        # Шапка закреплена, значит первая строка читается как заголовок.
        self.assertEqual(sheet.freeze_panes, "A2")
        self.assertEqual(sheet.cell(row=1, column=1).value, "Номер")
        numbers = [sheet.cell(row=index, column=1).value for index in range(2, sheet.max_row + 1)]
        self.assertIn("EXP-OWN-1", numbers)

    def test_xlsx_keeps_quantity_as_number(self):
        # По количеству в Excel считают формулы, поэтому в файл идёт число,
        # а не строка (в CSV остаётся текст: формат всё равно текстовый).
        response = self.api(self.storekeeper).get(DOCUMENTS_EXPORT, {"export": "xlsx"})

        sheet = load_workbook(BytesIO(response.content)).active
        header = [cell.value for cell in sheet[1]]
        quantity_column = header.index("Всего, количество") + 1
        value = sheet.cell(row=2, column=quantity_column).value

        # openpyxl может вернуть int, если дробной части нет: важен сам факт,
        # что в файле число, а не строка.
        self.assertNotIsInstance(value, str)
        self.assertEqual(float(value), 7.0)

    def test_export_requires_role(self):
        self.assertEqual(APIClient().get(DOCUMENTS_EXPORT).status_code, 401)
        self.assertEqual(self.api(self.outsider).get(DOCUMENTS_EXPORT).status_code, 403)

    def test_export_does_not_depend_on_page_size(self):
        # Постраничный вывод ограничен 100 строками, а выгрузка — нет: иначе
        # файл молча терял бы данные на больших отборах.
        for index in range(3):
            document = Document.objects.create(
                number=f"EXP-MANY-{index}",
                doc_type=DocumentType.INCOME,
                author=self.storekeeper,
            )
            DocumentLine.objects.create(
                document=document,
                product=self.product2,
                cell=self.cell_b,
                quantity=Decimal("1"),
                direction="in",
            )

        rows = self.csv_rows(self.api(self.storekeeper).get(DOCUMENTS_EXPORT, {"page_size": "1"}))

        self.assertGreaterEqual(len(rows) - 1, 4)

    def test_list_page_query_count_is_bounded(self):
        # Автор, строки и количество берутся подготовленными запросами, а не
        # отдельным запросом на каждую строку файла.
        with self.assertNumQueries(4):
            self.api(self.storekeeper).get(DOCUMENTS_EXPORT)


class PrintFormTests(ExportTestCase):
    """Печатная форма документа."""

    def test_print_form_contains_lines_and_signatures(self):
        response = self.api(self.storekeeper).get(f"/api/documents/{self.own_document.pk}/print/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "text/html; charset=utf-8")
        html = response.content.decode("utf-8")
        self.assertIn("EXP-OWN-1", html)
        self.assertIn(self.product.name, html)
        self.assertIn("Итого", html)
        self.assertIn("Сдал", html)
        # Кнопка печати есть на экране и скрыта в печатной версии.
        self.assertIn("window.print()", html)
        self.assertIn("@media print", html)

    def test_print_form_of_foreign_document_is_404(self):
        response = self.api(self.storekeeper).get(
            f"/api/documents/{self.foreign_document.pk}/print/"
        )

        self.assertEqual(response.status_code, 404)

    def test_print_form_requires_role(self):
        self.assertEqual(
            APIClient().get(f"/api/documents/{self.own_document.pk}/print/").status_code, 401
        )


class OtherExportsTests(ExportTestCase):
    """Выгрузки остатков и истории движения."""

    def test_stock_export(self):
        response = self.api(self.logist).get("/api/stock/export/")

        self.assertEqual(response.status_code, 200)
        rows = self.csv_rows(response)
        self.assertEqual(rows[0][0], "Артикул")
        self.assertIn(self.product.sku, [row[0] for row in rows[1:]])

    def test_movements_export(self):
        response = self.api(self.logist).get("/api/movements/export/")

        self.assertEqual(response.status_code, 200)
        rows = self.csv_rows(response)
        self.assertEqual(rows[0][0], "Когда")
        self.assertIn(self.product.sku, [row[1] for row in rows[1:]])
        self.assertIn("EXP-OWN-1", [row[7] for row in rows[1:]])

    def test_movements_export_as_xlsx(self):
        response = self.api(self.logist).get("/api/movements/export/", {"export": "xlsx"})

        self.assertEqual(response.status_code, 200)
        workbook = load_workbook(BytesIO(response.content))
        self.assertEqual(workbook.active.title, "Движения")
