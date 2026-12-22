"""Фильтры журнала: по объекту, действию, автору и периоду."""

from django_filters import rest_framework as filters

from .models import AuditRecord


class AuditRecordFilter(filters.FilterSet):
    """Отбор записей для экрана аудита."""

    created_after = filters.IsoDateTimeFilter(field_name="created_at", lookup_expr="gte")
    created_before = filters.IsoDateTimeFilter(field_name="created_at", lookup_expr="lte")
    actor = filters.CharFilter(field_name="actor_username", lookup_expr="iexact")

    class Meta:
        model = AuditRecord
        fields = ["action", "entity", "actor", "created_after", "created_before"]
