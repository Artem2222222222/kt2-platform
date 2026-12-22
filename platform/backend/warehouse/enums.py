"""Перечисления предметной области склада.

Вынесены из models.py, чтобы автомат статусов (workflow.py) мог ссылаться на
статусы документа, не импортируя модели: иначе получился бы циклический импорт
models → workflow → models.
"""

from django.db import models


class ProductUnit(models.TextChoices):
    """Единица измерения товара."""

    PIECE = "piece", "шт"
    KG = "kg", "кг"
    LITER = "liter", "л"
    PACK = "pack", "упак"


class DocumentType(models.TextChoices):
    """Тип складского документа."""

    INCOME = "income", "Приход"
    OUTCOME = "outcome", "Расход"
    ADJUSTMENT = "adjustment", "Расхождение по инвентаризации"


class DocumentStatus(models.TextChoices):
    """Статус документа: конечный автомат «черновик → проведён → отменён»."""

    DRAFT = "draft", "Черновик"
    POSTED = "posted", "Проведён"
    CANCELLED = "cancelled", "Отменён"


class LineDirection(models.TextChoices):
    """Направление строки документа относительно склада."""

    IN = "in", "Оприходование"
    OUT = "out", "Списание"


class InventoryStatus(models.TextChoices):
    """Статус инвентаризации."""

    DRAFT = "draft", "Черновик"
    IN_PROGRESS = "in_progress", "Идёт подсчёт"
    COMPLETED = "completed", "Завершена"
    CANCELLED = "cancelled", "Отменена"


class MovementKind(models.TextChoices):
    """Причина движения товара — из неё складывается история."""

    INCOME = "income", "Приход по документу"
    OUTCOME = "outcome", "Расход по документу"
    INVENTORY = "inventory", "Корректировка по инвентаризации"
    CANCEL_INCOME = "cancel_income", "Отмена прихода"
    CANCEL_OUTCOME = "cancel_outcome", "Отмена расхода"
