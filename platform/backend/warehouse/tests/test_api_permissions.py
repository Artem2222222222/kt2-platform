"""Права ролей и объектный уровень API.

Проверяются три разных отказа, и они не взаимозаменяемы:

* 401 — пользователь не вошёл (нужен токен);
* 403 — вошёл, но действие не для его роли;
* 404 — действие разрешено, но объекта для него не существует (чужой документ).
"""

from decimal import Decimal

from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from warehouse import services
from warehouse.enums import DocumentType
from warehouse.models import Inventory

from .base import DEFAULT_PASSWORD, WarehouseTestCase


class AuthenticationTests(WarehouseTestCase, TestCase):
    """Анонимный доступ и вход по JWT."""

    def test_anonymous_gets_401(self):
        response = APIClient().get(reverse("product-list"))
        self.assertEqual(response.status_code, 401)

    def test_anonymous_gets_401_on_documents(self):
        response = APIClient().get(reverse("document-list"))
        self.assertEqual(response.status_code, 401)

    def test_jwt_token_flow(self):
        """Настоящий вход по логину и паролю, а не force_authenticate."""
        client = APIClient()
        response = client.post(
            reverse("token_obtain_pair"),
            {"username": "storekeeper", "password": DEFAULT_PASSWORD},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        access = response.json()["access"]
        self.assertIn("refresh", response.json())

        client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        me = client.get(reverse("me"))
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["username"], "storekeeper")

        refreshed = APIClient().post(
            reverse("token_refresh"),
            {"refresh": response.json()["refresh"]},
            format="json",
        )
        self.assertEqual(refreshed.status_code, 200)
        self.assertIn("access", refreshed.json())

    def test_me_returns_roles(self):
        response = self.api(self.logist).get(reverse("me"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["roles"], ["Логист"])

    def test_me_for_superuser_returns_all_roles(self):
        root = self.make_user("root", None, superuser=True)
        response = self.api(root).get(reverse("me"))
        self.assertEqual(sorted(response.json()["roles"]), ["Администратор", "Кладовщик", "Логист"])


class RolePermissionTests(WarehouseTestCase, TestCase):
    """Какая роль что может."""

    def test_user_without_role_gets_403(self):
        response = self.api(self.outsider).get(reverse("product-list"))
        self.assertEqual(response.status_code, 403)

    def test_all_roles_can_read_products(self):
        for user in (self.storekeeper, self.logist, self.admin):
            with self.subTest(user=user.username):
                response = self.api(user).get(reverse("product-list"))
                self.assertEqual(response.status_code, 200)

    def test_storekeeper_can_create_product(self):
        response = self.api(self.storekeeper).post(
            reverse("product-list"),
            {"sku": "SKU-NEW", "name": "Новый товар", "unit": "piece"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)

    def test_logist_cannot_create_product(self):
        response = self.api(self.logist).post(
            reverse("product-list"),
            {"sku": "SKU-NO", "name": "Не должен появиться", "unit": "piece"},
            format="json",
        )
        self.assertEqual(response.status_code, 403)

    def test_logist_cannot_create_document(self):
        response = self.api(self.logist).post(
            reverse("document-list"),
            {
                "doc_type": DocumentType.INCOME,
                "lines": [{"product": self.product.pk, "cell": self.cell_a.pk, "quantity": "1"}],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 403)

    def test_storekeeper_cannot_cancel_document(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-P-1",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        response = self.api(self.storekeeper).post(
            reverse("document-cancel", args=[document.pk]), {}, format="json"
        )
        self.assertEqual(response.status_code, 403)

    def test_logist_cannot_post_document(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-P-2",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        response = self.api(self.logist).post(
            reverse("document-post", args=[document.pk]), {}, format="json"
        )
        self.assertEqual(response.status_code, 403)

    def test_logist_cannot_create_inventory(self):
        response = self.api(self.logist).post(reverse("inventory-list"), {}, format="json")
        self.assertEqual(response.status_code, 403)

    def test_storekeeper_cannot_cancel_inventory(self):
        inventory = Inventory.objects.create(number="INV-P-1", author=self.storekeeper)
        response = self.api(self.storekeeper).post(
            reverse("inventory-cancel", args=[inventory.pk]), {}, format="json"
        )
        self.assertEqual(response.status_code, 403)

    def test_logist_cannot_start_inventory(self):
        inventory = Inventory.objects.create(number="INV-P-2", author=self.storekeeper)
        response = self.api(self.logist).post(
            reverse("inventory-start", args=[inventory.pk]), {}, format="json"
        )
        self.assertEqual(response.status_code, 403)

    def test_admin_can_do_both_sides(self):
        document = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-P-3",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("2")}],
        )
        client = self.api(self.admin)
        self.assertEqual(
            client.post(
                reverse("document-post", args=[document.pk]), {}, format="json"
            ).status_code,
            200,
        )
        self.assertEqual(
            client.post(
                reverse("document-cancel", args=[document.pk]), {}, format="json"
            ).status_code,
            200,
        )


class ObjectLevelTests(WarehouseTestCase, TestCase):
    """Объектный уровень: чужой документ отдаёт 404, а не 403."""

    def setUp(self):
        self.own = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.storekeeper,
            number="IN-O-1",
            lines=[{"product": self.product, "cell": self.cell_a, "quantity": Decimal("1")}],
        )
        self.foreign = services.create_document(
            doc_type=DocumentType.INCOME,
            author=self.logist,
            number="IN-O-2",
            lines=[{"product": self.product, "cell": self.cell_b, "quantity": Decimal("1")}],
        )

    def test_storekeeper_sees_only_own_documents(self):
        response = self.api(self.storekeeper).get(reverse("document-list"))
        numbers = [item["number"] for item in response.json()["results"]]
        self.assertEqual(numbers, ["IN-O-1"])

    def test_storekeeper_gets_404_for_foreign_document(self):
        response = self.api(self.storekeeper).get(
            reverse("document-detail", args=[self.foreign.pk])
        )
        self.assertEqual(response.status_code, 404)

    def test_logist_sees_every_document(self):
        response = self.api(self.logist).get(reverse("document-list"))
        numbers = sorted(item["number"] for item in response.json()["results"])
        self.assertEqual(numbers, ["IN-O-1", "IN-O-2"])

    def test_logist_can_cancel_foreign_document(self):
        response = self.api(self.logist).post(
            reverse("document-cancel", args=[self.own.pk]), {}, format="json"
        )
        self.assertEqual(response.status_code, 200)

    def test_storekeeper_cannot_update_foreign_document(self):
        response = self.api(self.storekeeper).patch(
            reverse("document-detail", args=[self.foreign.pk]),
            {"comment": "чужое"},
            format="json",
        )
        self.assertEqual(response.status_code, 404)

    def test_inventory_object_level(self):
        own = Inventory.objects.create(number="INV-O-1", author=self.storekeeper)
        foreign = Inventory.objects.create(number="INV-O-2", author=self.logist)
        client = self.api(self.storekeeper)
        numbers = [
            item["number"] for item in client.get(reverse("inventory-list")).json()["results"]
        ]
        self.assertEqual(numbers, ["INV-O-1"])
        self.assertEqual(
            client.get(reverse("inventory-detail", args=[foreign.pk])).status_code, 404
        )
        self.assertEqual(client.get(reverse("inventory-detail", args=[own.pk])).status_code, 200)
