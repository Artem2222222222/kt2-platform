"""Сериализаторы журнала аудита."""

from rest_framework import serializers

from .models import AuditRecord


class AuditRecordSerializer(serializers.ModelSerializer):
    """Запись журнала для экрана аудита."""

    action_display = serializers.CharField(source="get_action_display", read_only=True)
    # Логин снимком: пользователь мог быть удалён, а журнал должен читаться.
    actor_name = serializers.CharField(source="actor_username", read_only=True)

    class Meta:
        model = AuditRecord
        fields = [
            "id",
            "created_at",
            "actor",
            "actor_name",
            "action",
            "action_display",
            "entity",
            "object_id",
            "object_repr",
            "changes",
            "comment",
        ]
        read_only_fields = fields
