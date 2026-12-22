"""Команда seed_demo: демонстрационные данные и повторный запуск без дублей."""

from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase

from warehouse.enums import DocumentStatus, DocumentType, InventoryStatus
from warehouse.management.commands.seed_demo import DEMO_USERS
from warehouse.models import (
    Document,
    Inventory,
    Product,
    StockItem,
    StockMovement,
    WarehouseCell,
)
from warehouse.workflow import ROLES

User = get_user_model()


def run_seed():
    """Запустить наполнение, не засоряя вывод теста."""
    call_command("seed_demo", stdout=StringIO())


class SeedDemoTests(TestCase):
    """Наполнение демо-данными."""

    def counts(self) -> dict:
        return {
            "products": Product.objects.count(),
            "cells": WarehouseCell.objects.count(),
            "stock": StockItem.objects.count(),
            "documents": Document.objects.count(),
            "inventories": Inventory.objects.count(),
            "movements": StockMovement.objects.count(),
            "users": User.objects.count(),
        }

    def test_seed_creates_data_for_every_scenario(self):
        run_seed()

        self.assertEqual(Product.objects.count(), 8)
        self.assertEqual(WarehouseCell.objects.count(), 10)
        self.assertTrue(StockItem.objects.filter(quantity__gt=0).exists())

        # Приход: проведённый и черновик.
        self.assertTrue(
            Document.objects.filter(
                number="IN-DEMO-0001", status=DocumentStatus.POSTED
            ).exists()
        )
        self.assertTrue(
            Document.objects.filter(
                number="IN-DEMO-0002", status=DocumentStatus.DRAFT
            ).exists()
        )
        # Расход: проведённый, черновик и отменённый.
        self.assertTrue(
            Document.objects.filter(
                number="OUT-DEMO-0001", status=DocumentStatus.POSTED
            ).exists()
        )
        self.assertTrue(
            Document.objects.filter(
                number="OUT-DEMO-0002", status=DocumentStatus.DRAFT
            ).exists()
        )
        self.assertTrue(
            Document.objects.filter(
                number="OUT-DEMO-0003", status=DocumentStatus.CANCELLED
            ).exists()
        )
        # Инвентаризация: завершённая с документом расхождений и в работе.
        completed = Inventory.objects.get(number="INV-DEMO-0001")
        self.assertEqual(completed.status, InventoryStatus.COMPLETED)
        self.assertIsNotNone(completed.discrepancy_document)
        self.assertEqual(completed.discrepancy_document.doc_type, DocumentType.ADJUSTMENT)
        self.assertEqual(
            Inventory.objects.get(number="INV-DEMO-0002").status, InventoryStatus.IN_PROGRESS
        )
        self.assertEqual(
            Inventory.objects.get(number="INV-DEMO-0003").status, InventoryStatus.DRAFT
        )
        # История движения товара не пуста — её показывают на защите.
        self.assertTrue(StockMovement.objects.exists())

    def test_seed_creates_one_user_per_role(self):
        run_seed()
        for username, (role, _, _) in DEMO_USERS.items():
            user = User.objects.get(username=username)
            with self.subTest(username=username):
                self.assertTrue(user.groups.filter(name=role).exists())
        self.assertTrue(User.objects.get(username="admin").is_superuser)

    def test_seed_creates_all_role_groups(self):
        run_seed()
        from django.contrib.auth.models import Group

        for role in ROLES:
            self.assertTrue(Group.objects.filter(name=role).exists())

    def test_seed_is_idempotent(self):
        run_seed()
        first = self.counts()
        run_seed()
        self.assertEqual(self.counts(), first)

    def test_seed_keeps_existing_password(self):
        """Повторный запуск не должен затирать пароль, сменённый вручную."""
        run_seed()
        user = User.objects.get(username="storekeeper")
        user.set_password("Changed-2026!")
        user.save()
        run_seed()
        user.refresh_from_db()
        self.assertTrue(user.check_password("Changed-2026!"))
