"""Единственная точка записи в журнал аудита."""

from .context import get_current_user
from .models import AuditAction, AuditRecord


def log_action(
    *,
    action: str,
    entity: str,
    object_id,
    object_repr: str = "",
    changes: dict | None = None,
    comment: str = "",
    actor=None,
) -> AuditRecord:
    """Пишет запись журнала и возвращает её.

    Автор берётся из контекста запроса, если не передан явно: сервисы вызывают
    `log_action` без пользователя, а команды управления — с `actor=None`
    (в журнале останется «система»).
    """
    # Явно переданный автор важнее контекста; если автора нет ни там, ни там
    # (команда управления, фоновая задача), в журнале останется «система».
    user = actor if actor is not None else get_current_user()
    return AuditRecord.objects.create(
        actor=user,
        actor_username=getattr(user, "username", "") or "",
        action=action,
        entity=entity,
        object_id=str(object_id),
        object_repr=object_repr[:200],
        changes=changes or {},
        comment=comment,
    )


def log_process(*, action: str, instance, comment: str = "", actor=None) -> AuditRecord:
    """Запись о переходе рабочего процесса: только смысл, без списка полей.

    Автор передаётся явно: сервис уже знает, кто выполняет переход, и не должен
    зависеть от того, вызвали его из запроса или из теста.
    """
    config_label = type(instance)._meta.verbose_name
    return log_action(
        action=action,
        entity=config_label,
        object_id=instance.pk,
        object_repr=str(instance),
        comment=comment,
        actor=actor,
    )


__all__ = ["AuditAction", "log_action", "log_process"]
