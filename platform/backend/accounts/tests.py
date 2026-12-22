"""Тесты своей модели пользователя.

Модель переиспользована из каркаса, но её поведение — часть платформы:
на неё ссылается `AUTH_USER_MODEL`, а роли выдаются через группы.
"""

from datetime import date

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.test import TestCase

from employees.models import Department, Employee

User = get_user_model()


class UserModelTests(TestCase):
    def test_str_is_username(self):
        user = User.objects.create_user("ivanov", password="Test-2026!")
        self.assertEqual(str(user), "ivanov")

    def test_user_links_to_employee_card(self):
        department = Department.objects.create(name="Склад")
        employee = Employee.objects.create(
            full_name="Иванов Иван",
            position="Кладовщик",
            department=department,
            hired_at=date(2026, 1, 12),
        )
        user = User.objects.create_user("ivanov", password="Test-2026!", employee=employee)
        self.assertEqual(user.employee, employee)
        # Обратная связь OneToOne: по карточке сотрудника находится пользователь.
        self.assertEqual(employee.user, user)

    def test_roles_are_stored_in_groups(self):
        group = Group.objects.create(name="Кладовщик")
        user = User.objects.create_user("petrov", password="Test-2026!")
        user.groups.add(group)
        self.assertEqual(list(user.groups.values_list("name", flat=True)), ["Кладовщик"])

    def test_phone_field_is_optional(self):
        user = User.objects.create_user("sidorov", password="Test-2026!")
        self.assertEqual(user.phone, "")
