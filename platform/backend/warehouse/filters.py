"""Фильтры списков API (django-filter).

Фильтры объявлены явно, а не через `fields = [...]`: так в схему OpenAPI
попадают понятные имена параметров, и фронтенд видит ровно те фильтры,
которые сервер поддерживает.
"""

import django_filters as filters
from django.db.models import Q

from .enums import DocumentStatus, DocumentType, InventoryStatus, MovementKind
from .models import Document, Inventory, Product, StockItem, StockMovement, WarehouseCell


class ProductFilter(filters.FilterSet):
    """Фильтры списка товаров."""

    sku = filters.CharFilter(lookup_expr="icontains", label="Артикул содержит")
    name = filters.CharFilter(lookup_expr="icontains", label="Название содержит")
    unit = filters.ChoiceFilter(choices=Product._meta.get_field("unit").choices)
    is_active = filters.BooleanFilter()

    class Meta:
        model = Product
        fields = ["sku", "name", "unit", "is_active"]


class WarehouseCellFilter(filters.FilterSet):
    """Фильтры списка ячеек."""

    code = filters.CharFilter(lookup_expr="icontains", label="Код содержит")
    zone = filters.CharFilter(lookup_expr="icontains", label="Зона содержит")
    is_active = filters.BooleanFilter()
    has_capacity = filters.BooleanFilter(
        method="filter_has_capacity", label="Есть ограничение вместимости"
    )

    class Meta:
        model = WarehouseCell
        fields = ["code", "zone", "is_active"]

    def filter_has_capacity(self, queryset, name, value):
        return queryset.filter(capacity__isnull=not value)


class StockItemFilter(filters.FilterSet):
    """Фильтры остатков: по товару, ячейке, зоне и величине остатка."""

    product = filters.NumberFilter(field_name="product_id")
    cell = filters.NumberFilter(field_name="cell_id")
    zone = filters.CharFilter(field_name="cell__zone", lookup_expr="icontains")
    product_sku = filters.CharFilter(field_name="product__sku", lookup_expr="icontains")
    quantity_min = filters.NumberFilter(field_name="quantity", lookup_expr="gte")
    quantity_max = filters.NumberFilter(field_name="quantity", lookup_expr="lte")
    in_stock = filters.BooleanFilter(method="filter_in_stock", label="Только непустые")

    class Meta:
        model = StockItem
        fields = ["product", "cell", "zone", "product_sku", "quantity_min", "quantity_max"]

    def filter_in_stock(self, queryset, name, value):
        if value:
            return queryset.filter(quantity__gt=0)
        return queryset.filter(quantity=0)


class DocumentFilter(filters.FilterSet):
    """Фильтры документов: тип, статус, автор, период, вложение."""

    doc_type = filters.ChoiceFilter(choices=DocumentType.choices)
    status = filters.ChoiceFilter(choices=DocumentStatus.choices)
    author = filters.NumberFilter(field_name="author_id")
    number = filters.CharFilter(lookup_expr="icontains")
    created_at = filters.DateFromToRangeFilter()
    has_attachment = filters.BooleanFilter(method="filter_has_attachment")

    class Meta:
        model = Document
        fields = ["doc_type", "status", "author", "number", "created_at"]

    def filter_has_attachment(self, queryset, name, value):
        if value:
            return queryset.exclude(attachment="")
        return queryset.filter(Q(attachment="") | Q(attachment__isnull=True))


class InventoryFilter(filters.FilterSet):
    """Фильтры инвентаризаций."""

    status = filters.ChoiceFilter(choices=InventoryStatus.choices)
    author = filters.NumberFilter(field_name="author_id")
    number = filters.CharFilter(lookup_expr="icontains")
    cell = filters.NumberFilter(field_name="cells__id")
    created_at = filters.DateFromToRangeFilter()

    class Meta:
        model = Inventory
        fields = ["status", "author", "number", "cell", "created_at"]


class StockMovementFilter(filters.FilterSet):
    """Фильтры истории движения товара."""

    kind = filters.ChoiceFilter(choices=MovementKind.choices)
    product = filters.NumberFilter(field_name="product_id")
    product_sku = filters.CharFilter(field_name="product__sku", lookup_expr="icontains")
    cell = filters.NumberFilter(method="filter_cell", label="Ячейка (откуда или куда)")
    document = filters.NumberFilter(field_name="document_id")
    inventory = filters.NumberFilter(field_name="inventory_id")
    created_at = filters.DateFromToRangeFilter()

    class Meta:
        model = StockMovement
        fields = ["kind", "product", "product_sku", "document", "inventory", "created_at"]

    def filter_cell(self, queryset, name, value):
        return queryset.filter(Q(cell_from_id=value) | Q(cell_to_id=value))
