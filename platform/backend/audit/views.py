"""API журнала аудита: только чтение и только администратору."""

from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema
from rest_framework import filters as drf_filters
from rest_framework import viewsets
from rest_framework.permissions import IsAdminUser

from warehouse.views import StandardPagination

from .filters import AuditRecordFilter
from .models import AuditRecord
from .serializers import AuditRecordSerializer


@extend_schema(tags=["audit"])
class AuditRecordViewSet(viewsets.ReadOnlyModelViewSet):
    """Журнал действий: администратор видит, кто и что менял.

    Права — `IsAdminUser`: журнал содержит действия всех ролей, поэтому
    кладовщику и логисту он не показывается (403), а анониму — 401.
    """

    queryset = AuditRecord.objects.select_related("actor").all()
    serializer_class = AuditRecordSerializer
    permission_classes = [IsAdminUser]
    pagination_class = StandardPagination
    filter_backends = [DjangoFilterBackend, drf_filters.SearchFilter, drf_filters.OrderingFilter]
    filterset_class = AuditRecordFilter
    search_fields = ["object_repr", "actor_username", "comment", "entity"]
    ordering_fields = ["created_at", "action", "entity"]
    ordering = ["-created_at"]
