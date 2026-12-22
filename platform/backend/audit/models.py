"""Модель журнала аудита: одна запись — одно действие над одним объектом."""

from django.conf import settings
from django.db import models
from django.db.models import Q


class AuditAction(models.TextChoices):
    """Виды действий, которые попадают в журнал."""

    CREATED = "created", "Создание"
    UPDATED = "updated", "Изменение"
    DELETED = "deleted", "Удаление"
    # Переходы рабочего процесса: их пишут сервисы, а не сигналы, потому что
    # смена статуса важна вместе с автором и комментарием.
    POSTED = "posted", "Проведение"
    CANCELLED = "cancelled", "Отмена"
    STARTED = "started", "Начало подсчёта"
    COMPLETED = "completed", "Завершение подсчёта"


class AuditRecord(models.Model):
    """Запись журнала: кто, что и когда изменил.

    Запись создаётся в той же транзакции, что и само изменение, поэтому откат
    действия откатывает и запись о нём — журнал не рассказывает о том, чего
    в базе не случилось.
    """

    created_at = models.DateTimeField("Когда", auto_now_add=True, db_index=True)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="audit_records",
        verbose_name="Кто",
    )
    # Логин сохраняем снимком: удаление пользователя не должно обезличивать журнал.
    actor_username = models.CharField("Логин автора", max_length=150, blank=True)
    action = models.CharField("Действие", max_length=20, choices=AuditAction.choices, db_index=True)
    entity = models.CharField("Объект", max_length=64, db_index=True)
    object_id = models.CharField("Идентификатор", max_length=40)
    object_repr = models.CharField("Название объекта", max_length=200, blank=True)
    # {"Название поля": [было, стало]} — ключи человекочитаемые, журнал читают люди.
    changes = models.JSONField("Изменения", default=dict, blank=True)
    comment = models.CharField("Комментарий", max_length=300, blank=True)

    class Meta:
        ordering = ["-created_at", "-pk"]
        verbose_name = "запись журнала"
        verbose_name_plural = "журнал действий"
        indexes = [
            models.Index(fields=["entity", "object_id"], name="audit_entity_object_idx"),
            models.Index(fields=["actor", "-created_at"], name="audit_actor_time_idx"),
        ]
        constraints = [
            models.CheckConstraint(condition=~Q(entity=""), name="audit_entity_not_blank"),
            models.CheckConstraint(condition=~Q(object_id=""), name="audit_object_id_not_blank"),
        ]

    def __str__(self) -> str:
        return f"{self.created_at:%d.%m.%Y %H:%M} {self.actor_username or 'система'}: {self.entity} {self.object_repr}"
