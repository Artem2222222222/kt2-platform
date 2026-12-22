"""Автомат статусов документа: допустимые и недопустимые переходы.

Проверяются обе стороны правила: и «из какого статуса в какой», и «кто именно».
Один и тот же переход может быть разрешён логисту и запрещён кладовщику —
именно это и есть ролевая часть автомата.
"""

from django.test import TestCase

from warehouse.enums import DocumentStatus
from warehouse.errors import WarehouseError
from warehouse.models import Document
from warehouse.workflow import (
    ROLE_ADMIN,
    ROLE_LOGIST,
    ROLE_STOREKEEPER,
    ROLES,
    allowed_transitions,
    can_transition,
    check_transition,
    has_any_role,
    user_roles,
)

from .base import WarehouseTestCase


class TransitionTableTests(WarehouseTestCase, TestCase):
    """Кто и куда может перевести документ."""

    def setUp(self):
        self.draft = Document.objects.create(
            number="IN-1", doc_type="income", author=self.storekeeper
        )

    def test_storekeeper_can_post_draft(self):
        self.assertEqual(allowed_transitions(self.draft, self.storekeeper), ["posted"])
        self.assertTrue(can_transition(self.draft, DocumentStatus.POSTED, self.storekeeper))

    def test_storekeeper_cannot_cancel_draft(self):
        self.assertFalse(can_transition(self.draft, DocumentStatus.CANCELLED, self.storekeeper))

    def test_logist_can_cancel_draft_but_cannot_post(self):
        self.assertEqual(allowed_transitions(self.draft, self.logist), ["cancelled"])
        self.assertFalse(can_transition(self.draft, DocumentStatus.POSTED, self.logist))

    def test_admin_can_both_post_and_cancel(self):
        self.assertEqual(
            sorted(allowed_transitions(self.draft, self.admin)), ["cancelled", "posted"]
        )

    def test_posted_document_can_only_be_cancelled(self):
        self.draft.status = DocumentStatus.POSTED
        self.assertEqual(allowed_transitions(self.draft, self.admin), ["cancelled"])
        self.assertFalse(can_transition(self.draft, DocumentStatus.POSTED, self.admin))

    def test_cancelled_is_terminal(self):
        self.draft.status = DocumentStatus.CANCELLED
        for user in (self.storekeeper, self.logist, self.admin):
            self.assertEqual(allowed_transitions(self.draft, user), [])

    def test_user_without_role_has_no_transitions(self):
        self.assertEqual(allowed_transitions(self.draft, self.outsider), [])
        self.assertFalse(has_any_role(self.outsider, *ROLES))

    def test_superuser_gets_every_role(self):
        root = self.make_user("root", None, superuser=True)
        self.assertEqual(user_roles(root), set(ROLES))

    def test_anonymous_user_has_no_roles(self):
        from django.contrib.auth.models import AnonymousUser

        self.assertEqual(user_roles(AnonymousUser()), set())


class CheckTransitionTests(WarehouseTestCase, TestCase):
    """Тексты отказов: пользователь должен понять, что именно не так."""

    def setUp(self):
        self.draft = Document.objects.create(
            number="IN-2", doc_type="income", author=self.storekeeper
        )

    def test_invalid_transition_reports_statuses(self):
        with self.assertRaises(WarehouseError) as ctx:
            check_transition(self.draft, DocumentStatus.POSTED, self.outsider)
        # Сначала проверяется сам переход, потом права: аутсайдеру сообщаем о правах.
        self.assertIn("Кладовщик", str(ctx.exception))

    def test_unknown_target_status_is_rejected(self):
        self.draft.status = DocumentStatus.CANCELLED
        with self.assertRaises(WarehouseError) as ctx:
            check_transition(self.draft, DocumentStatus.POSTED, self.admin)
        self.assertIn("нельзя перейти", str(ctx.exception))

    def test_allowed_transition_passes_silently(self):
        check_transition(self.draft, DocumentStatus.POSTED, self.storekeeper)

    def test_role_constants_are_stable(self):
        """Имена ролей — часть контракта с группами Django, их нельзя менять молча."""
        self.assertEqual(ROLE_STOREKEEPER, "Кладовщик")
        self.assertEqual(ROLE_LOGIST, "Логист")
        self.assertEqual(ROLE_ADMIN, "Администратор")
