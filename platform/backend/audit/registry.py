"""Реестр моделей, изменения которых попадают в журнал.

Поля не перечисляются руками: берутся все обычные поля модели, кроме
служебных отметок времени и полей из `ignore`. Так новая колонка в модели
начинает аудироваться сама, и список не приходится поддерживать вручную.
"""

from dataclasses import dataclass, field

from django.db import models

from warehouse.models import Document, Inventory, Product, WarehouseCell


@dataclass(frozen=True)
class AuditedModel:
    """Настройки аудита одной модели."""

    label: str
    #: Поля, которые не пишем в журнал.
    ignore: frozenset[str] = field(default_factory=frozenset)
    #: Поля, изменение которых пишут сервисы отдельной записью процесса.
    process_fields: frozenset[str] = field(default_factory=frozenset)


AUDITED: dict[type[models.Model], AuditedModel] = {
    Product: AuditedModel(label="Товар"),
    WarehouseCell: AuditedModel(label="Ячейка хранения"),
    Document: AuditedModel(
        label="Документ",
        # Статус меняет автомат: сервис пишет отдельную запись «Проведение» или
        # «Отмена» с автором и комментарием, и дублировать её изменением поля
        # незачем.
        process_fields=frozenset({"status", "posted_at", "cancelled_at"}),
    ),
    Inventory: AuditedModel(
        label="Инвентаризация",
        # Подсчёт и завершение — тоже переходы процесса: их пишут сервисы,
        # вместе с комментарием и ссылкой на документ расхождений.
        process_fields=frozenset(
            {"status", "started_at", "completed_at", "comment", "discrepancy_document"}
        ),
    ),
}


def is_audited(model: type[models.Model]) -> bool:
    """Нужно ли аудировать модель."""
    return model in AUDITED


def watched_fields(model: type[models.Model]) -> list[str]:
    """Поля модели, изменения которых попадают в журнал."""
    config = AUDITED[model]
    names = []
    for meta_field in model._meta.concrete_fields:
        if meta_field.primary_key or meta_field.name in config.ignore:
            continue
        if getattr(meta_field, "auto_now", False) or getattr(meta_field, "auto_now_add", False):
            continue
        names.append(meta_field.name)
    return names


def field_labels(model: type[models.Model]) -> dict[str, str]:
    """Человекочитаемые названия полей: в журнале нужны они, а не `doc_type`."""
    return {
        meta_field.name: str(meta_field.verbose_name) for meta_field in model._meta.concrete_fields
    }


def render(value) -> str | None:
    """Приводит значение поля к виду, пригодному для JSON."""
    if value is None or value == "":
        return None
    if isinstance(value, models.Model):
        return str(value)
    if hasattr(value, "name") and not isinstance(value, str):  # FileField
        return value.name or None
    return str(value)
