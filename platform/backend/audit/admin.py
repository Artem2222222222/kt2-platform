"""Журнал в admin-панели: только чтение, удалять историю нельзя."""

from django.contrib import admin

from .models import AuditRecord


@admin.register(AuditRecord)
class AuditRecordAdmin(admin.ModelAdmin):
    """Просмотр журнала: правка и удаление запрещены."""

    list_display = ("created_at", "actor_username", "action", "entity", "object_repr")
    list_filter = ("action", "entity")
    search_fields = ("object_repr", "actor_username", "comment")
    readonly_fields = (
        "created_at",
        "actor",
        "actor_username",
        "action",
        "entity",
        "object_id",
        "object_repr",
        "changes",
        "comment",
    )
    date_hierarchy = "created_at"

    def has_add_permission(self, request) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False
