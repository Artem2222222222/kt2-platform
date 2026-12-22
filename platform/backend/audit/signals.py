"""Обработчики сигналов: пишут в журнал создание, изменение и удаление.

Перед сохранением запоминаем прежние значения полей, после сохранения —
сравниваем. Так в журнал попадает именно разница, а не объект целиком.
Сохранение без изменений записи не создаёт: иначе журнал забьётся шумом.
"""

from django.db.models.signals import post_delete, post_save, pre_save
from django.dispatch import receiver

from .models import AuditAction
from .registry import AUDITED, field_labels, render, watched_fields
from .services import log_action


@receiver(pre_save)
def capture_previous_state(sender, instance, **kwargs) -> None:
    """Запоминает состояние объекта до сохранения."""
    if sender not in AUDITED or instance.pk is None:
        return
    try:
        previous = sender.objects.get(pk=instance.pk)
    except sender.DoesNotExist:
        return
    instance._audit_previous = {  # noqa: SLF001 - служебный атрибут экземпляра
        name: render(getattr(previous, name)) for name in watched_fields(sender)
    }
    instance._audit_repr = str(previous)  # noqa: SLF001


@receiver(post_save)
def record_save(sender, instance, created, **kwargs) -> None:
    """Пишет создание или изменение объекта."""
    config = AUDITED.get(sender)
    if config is None:
        return

    labels = field_labels(sender)
    if created:
        changes = {
            labels[name]: [None, render(getattr(instance, name))]
            for name in watched_fields(sender)
            if render(getattr(instance, name)) is not None
        }
        if changes:
            log_action(
                action=AuditAction.CREATED,
                entity=config.label,
                object_id=instance.pk,
                object_repr=str(instance),
                changes=changes,
            )
        return

    previous = getattr(instance, "_audit_previous", None)
    if previous is None:
        return
    changes = {}
    for name in watched_fields(sender):
        if name in config.process_fields:
            # Смену статуса пишет сервис перехода, здесь она была бы дублем.
            continue
        now = render(getattr(instance, name))
        if previous.get(name) != now:
            changes[labels[name]] = [previous.get(name), now]
    if changes:
        log_action(
            action=AuditAction.UPDATED,
            entity=config.label,
            object_id=instance.pk,
            object_repr=str(instance),
            changes=changes,
        )


@receiver(post_delete)
def record_delete(sender, instance, **kwargs) -> None:
    """Пишет удаление объекта: значения полей сохраняются на память."""
    config = AUDITED.get(sender)
    if config is None:
        return
    labels = field_labels(sender)
    changes = {
        labels[name]: [render(getattr(instance, name)), None]
        for name in watched_fields(sender)
        if render(getattr(instance, name)) is not None
    }
    log_action(
        action=AuditAction.DELETED,
        entity=config.label,
        object_id=instance.pk,
        object_repr=str(instance),
        changes=changes,
    )
