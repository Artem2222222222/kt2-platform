"""Журнал аудита (расширение Р9).

Проверяется три вещи: что вообще попадает в журнал (создание, правка, удаление
и переходы процесса), кто указывается автором и кто имеет право читать журнал.
"""

from decimal import Decimal

from django.test import TestCase
from rest_framework.test import APIClient

from audit.models import AuditRecord
from audit.registry import AUDITED, watched_fields
from warehouse.enums import DocumentStatus, DocumentType
from warehouse.models import Document, DocumentLine, Product
from warehouse.services import post_document
from warehouse.tests.base import WarehouseTestCase


class AuditSignalTests(WarehouseTestCase, TestCase):
    """Что и как пишется в журнал обработчиками сигналов."""

    def product_payload(self, sku: str = "AUD-1") -> dict:
        return {"sku": sku, "name": "Товар для аудита", "unit": "piece"}

    def test_create_is_recorded_with_author_from_request(self):
        before = AuditRecord.objects.filter(action="created", entity="Товар").count()

        response = self.api(self.storekeeper).post(
            "/api/products/", self.product_payload(), format="json"
        )

        self.assertEqual(response.status_code, 201)
        records = AuditRecord.objects.filter(action="created", entity="Товар")
        self.assertEqual(records.count(), before + 1)
        record = records.order_by("-pk").first()
        # Автора middleware берёт из запроса: в журнале видно, кто именно завёл товар.
        self.assertEqual(record.actor, self.storekeeper)
        self.assertEqual(record.actor_username, "storekeeper")
        self.assertIn("Название", record.changes)
        self.assertEqual(record.changes["Название"][0], None)

    def test_update_records_only_changed_fields(self):
        product = Product.objects.create(sku="AUD-2", name="До правки")

        response = self.api(self.storekeeper).put(
            f"/api/products/{product.pk}/",
            {"sku": "AUD-2", "name": "После правки", "unit": "piece"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        record = AuditRecord.objects.filter(action="updated", object_id=str(product.pk)).first()
        self.assertIsNotNone(record)
        self.assertEqual(record.changes, {"Название": ["До правки", "После правки"]})

    def test_save_without_changes_does_not_create_record(self):
        product = Product.objects.create(sku="AUD-3", name="Без изменений")
        before = AuditRecord.objects.filter(object_id=str(product.pk), action="updated").count()

        product.name = product.name
        product.save(update_fields=["name"])

        after = AuditRecord.objects.filter(object_id=str(product.pk), action="updated").count()
        self.assertEqual(after, before)

    def test_delete_is_recorded(self):
        product = Product.objects.create(sku="AUD-4", name="На удаление")
        # После delete() первичный ключ обнуляется, поэтому запоминаем его заранее.
        product_pk = product.pk

        product.delete()

        record = AuditRecord.objects.filter(action="deleted", object_id=str(product_pk)).first()
        self.assertIsNotNone(record)
        self.assertEqual(record.entity, "Товар")
        self.assertEqual(record.changes["Артикул"], ["AUD-4", None])

    def test_action_without_request_is_recorded_as_system(self):
        # Так выглядят действия команд управления: пользователя в контексте нет.
        Product.objects.create(sku="AUD-5", name="Из команды")

        record = AuditRecord.objects.filter(action="created").order_by("-pk").first()
        self.assertIsNone(record.actor)
        self.assertEqual(record.actor_username, "")

    def test_transition_is_recorded_once_without_status_diff(self):
        document = Document.objects.create(
            number="AUD-DOC-1",
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
        )
        DocumentLine.objects.create(
            document=document,
            product=self.product,
            cell=self.cell_a,
            quantity=Decimal("5"),
            direction="in",
        )
        AuditRecord.objects.all().delete()

        post_document(document, user=self.storekeeper, comment="Проверка аудита")

        records = AuditRecord.objects.all()
        # Одна запись о переходе вместо двух: статус не дублируется сигналом.
        self.assertEqual(records.count(), 1)
        record = records.first()
        self.assertEqual(record.action == "posted", True)
        self.assertEqual(record.actor_username, "storekeeper")
        self.assertEqual(record.comment, "Проверка аудита")
        # Статус читаем из базы: сервис работает с перечитанной под блокировкой
        # строкой, поэтому у объекта в памяти остаётся прежний статус.
        self.assertEqual(Document.objects.get(pk=document.pk).status, DocumentStatus.POSTED)

    def test_audit_record_is_not_audited_itself(self):
        # Иначе журнал писал бы сам о себе бесконечно.
        self.assertNotIn(AuditRecord, AUDITED)
        before = AuditRecord.objects.count()
        AuditRecord.objects.create(action="created", entity="Проверка", object_id="1")
        self.assertEqual(AuditRecord.objects.count(), before + 1)

    def test_watched_fields_skip_service_columns(self):
        fields = watched_fields(Document)
        self.assertIn("number", fields)
        self.assertNotIn("created_at", fields)


class AuditApiTests(WarehouseTestCase, TestCase):
    """Экран аудита: права и отборы."""

    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.staff = cls.make_user("auditor", None, superuser=True)
        cls.document = Document.objects.create(
            number="AUD-DOC-2",
            doc_type=DocumentType.OUTCOME,
            author=cls.storekeeper,
        )

    def test_anonymous_gets_401(self):
        response = APIClient().get("/api/audit/")

        self.assertEqual(response.status_code, 401)

    def test_roles_without_admin_rights_get_403(self):
        for user in (self.storekeeper, self.logist, self.outsider):
            with self.subTest(user=user.username):
                response = self.api(user).get("/api/audit/")
                self.assertEqual(response.status_code, 403)

    def test_admin_sees_journal(self):
        response = self.api(self.staff).get("/api/audit/")

        self.assertEqual(response.status_code, 200)
        self.assertGreater(response.data["count"], 0)
        first = response.data["results"][0]
        self.assertIn("action_display", first)
        self.assertIn("actor_name", first)

    def test_journal_is_read_only(self):
        response = self.api(self.staff).post("/api/audit/", {}, format="json")

        self.assertEqual(response.status_code, 405)

    def test_filters(self):
        document = Document.objects.create(
            number="AUD-DOC-3", doc_type=DocumentType.INCOME, author=self.logist
        )
        DocumentLine.objects.create(
            document=document,
            product=self.product2,
            cell=self.cell_b,
            quantity=Decimal("3"),
            direction="in",
        )
        post_document(document, user=self.storekeeper, comment="Отбор по действию")

        by_action = self.api(self.staff).get("/api/audit/", {"action": "posted"})
        by_entity = self.api(self.staff).get("/api/audit/", {"entity": "Документ"})
        by_actor = self.api(self.staff).get("/api/audit/", {"actor": "storekeeper"})

        self.assertEqual(by_action.status_code, 200)
        self.assertTrue(all(row["action"] == "posted" for row in by_action.data["results"]))
        self.assertTrue(all(row["entity"] == "Документ" for row in by_entity.data["results"]))
        self.assertTrue(all(row["actor_name"] == "storekeeper" for row in by_actor.data["results"]))

    def test_search_finds_document_number(self):
        response = self.api(self.staff).get("/api/audit/", {"search": "AUD-DOC-2"})

        self.assertEqual(response.status_code, 200)
        self.assertTrue(any("AUD-DOC-2" in row["object_repr"] for row in response.data["results"]))

    def test_period_filter(self):
        self.document.comment = "правка для периода"
        self.document.save(update_fields=["comment"])

        past = self.api(self.staff).get("/api/audit/", {"created_after": "2000-01-01T00:00:00Z"})
        future = self.api(self.staff).get("/api/audit/", {"created_after": "2999-01-01T00:00:00Z"})

        self.assertGreater(past.data["count"], 0)
        self.assertEqual(future.data["count"], 0)

    def test_list_has_no_n_plus_one(self):
        # Автор подтягивается select_related: на страницу уходит два запроса —
        # количество и сама страница.
        with self.assertNumQueries(2):
            self.api(self.staff).get("/api/audit/")
