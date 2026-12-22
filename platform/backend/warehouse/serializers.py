"""Сериализаторы API склада.

Разделение на «чтение» и «запись» сделано осознанно: у документа на чтение
уходит вложенная история, строки и `allowed_transitions`, а на запись —
только то, что пользователь действительно вправе задать. Один общий
сериализатор пришлось бы защищать кучей `read_only`, и любая новая правка
рисковала бы открыть запись в поле, которое менять нельзя.
"""

from decimal import Decimal

from django.contrib.auth import get_user_model
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from .enums import DocumentType
from .models import (
    Document,
    DocumentLine,
    DocumentStatusLog,
    Inventory,
    InventoryLine,
    Product,
    StockItem,
    StockMovement,
    WarehouseCell,
)
from .workflow import user_roles
from .validators import validate_attachment_extension, validate_attachment_size

User = get_user_model()

#: Минимальное количество в строке документа: ноль и минус запрещены.
MIN_QUANTITY = Decimal("0.001")


class UserSerializer(serializers.ModelSerializer):
    """Текущий пользователь: кто он и какие у него роли."""

    roles = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "first_name", "last_name", "email", "roles", "is_superuser"]

    @extend_schema_field(serializers.ListField(child=serializers.CharField()))
    def get_roles(self, obj) -> list[str]:
        return sorted(user_roles(obj))


class ProductSerializer(serializers.ModelSerializer):
    """Товар. `total_quantity` считается по остаткам, а не хранится в товаре."""

    unit_display = serializers.CharField(source="get_unit_display", read_only=True)
    total_quantity = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "sku",
            "name",
            "unit",
            "unit_display",
            "description",
            "is_active",
            "created_at",
            "total_quantity",
        ]
        read_only_fields = ["created_at"]

    @extend_schema_field(serializers.DecimalField(max_digits=12, decimal_places=3))
    def get_total_quantity(self, obj) -> Decimal:
        """Сумма остатков. В списке приходит аннотацией, в карточке — запросом."""
        annotated = getattr(obj, "stock_total", None)
        return annotated if annotated is not None else obj.total_quantity


class WarehouseCellSerializer(serializers.ModelSerializer):
    """Ячейка хранения. `used_quantity` — сколько в ней лежит сейчас."""

    used_quantity = serializers.SerializerMethodField()

    class Meta:
        model = WarehouseCell
        fields = [
            "id",
            "code",
            "zone",
            "capacity",
            "is_active",
            "created_at",
            "used_quantity",
        ]
        read_only_fields = ["created_at"]

    @extend_schema_field(serializers.DecimalField(max_digits=12, decimal_places=3))
    def get_used_quantity(self, obj) -> Decimal:
        annotated = getattr(obj, "stock_total", None)
        return annotated if annotated is not None else obj.used_quantity


class StockItemSerializer(serializers.ModelSerializer):
    """Остаток товара в ячейке."""

    product_sku = serializers.CharField(source="product.sku", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_unit = serializers.CharField(source="product.unit", read_only=True)
    cell_code = serializers.CharField(source="cell.code", read_only=True)
    cell_zone = serializers.CharField(source="cell.zone", read_only=True)

    class Meta:
        model = StockItem
        fields = [
            "id",
            "product",
            "product_sku",
            "product_name",
            "product_unit",
            "cell",
            "cell_code",
            "cell_zone",
            "quantity",
            "updated_at",
        ]


class DocumentLineSerializer(serializers.ModelSerializer):
    """Строка документа на чтение."""

    product_sku = serializers.CharField(source="product.sku", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_unit = serializers.CharField(source="product.unit", read_only=True)
    cell_code = serializers.CharField(source="cell.code", read_only=True, default=None)
    direction_display = serializers.CharField(source="get_direction_display", read_only=True)

    class Meta:
        model = DocumentLine
        fields = [
            "id",
            "product",
            "product_sku",
            "product_name",
            "product_unit",
            "cell",
            "cell_code",
            "quantity",
            "direction",
            "direction_display",
        ]


class DocumentLineWriteSerializer(serializers.Serializer):
    """Строка документа на запись."""

    product = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all())
    cell = serializers.PrimaryKeyRelatedField(
        queryset=WarehouseCell.objects.all(), required=False, allow_null=True
    )
    quantity = serializers.DecimalField(
        max_digits=12, decimal_places=3, min_value=MIN_QUANTITY
    )


class DocumentStatusLogSerializer(serializers.ModelSerializer):
    """Запись журнала переходов."""

    changed_by_username = serializers.CharField(
        source="changed_by.username", read_only=True, default=None
    )
    from_status_display = serializers.CharField(
        source="get_from_status_display", read_only=True
    )
    to_status_display = serializers.CharField(source="get_to_status_display", read_only=True)

    class Meta:
        model = DocumentStatusLog
        fields = [
            "id",
            "from_status",
            "from_status_display",
            "to_status",
            "to_status_display",
            "changed_by",
            "changed_by_username",
            "comment",
            "created_at",
        ]


class DocumentSerializer(serializers.ModelSerializer):
    """Документ на чтение: строки, журнал и доступные текущему пользователю переходы."""

    doc_type_display = serializers.CharField(source="get_doc_type_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    author_username = serializers.CharField(source="author.username", read_only=True)
    lines = DocumentLineSerializer(many=True, read_only=True)
    history = DocumentStatusLogSerializer(many=True, read_only=True)
    allowed_transitions = serializers.SerializerMethodField()
    total_quantity = serializers.SerializerMethodField()

    class Meta:
        model = Document
        fields = [
            "id",
            "number",
            "doc_type",
            "doc_type_display",
            "status",
            "status_display",
            "author",
            "author_username",
            "comment",
            "attachment",
            "created_at",
            "posted_at",
            "cancelled_at",
            "total_quantity",
            "lines",
            "history",
            "allowed_transitions",
        ]

    @extend_schema_field(serializers.ListField(child=serializers.CharField()))
    def get_allowed_transitions(self, obj) -> list[str]:
        """Переходы, доступные именно этому пользователю.

        Фронтенд рисует кнопки по этому полю, а не по своей копии правил:
        правила автомата живут на сервере в одном месте.
        """
        request = self.context.get("request")
        if request is None:
            return []
        return obj.allowed_transitions(request.user)

    @extend_schema_field(serializers.DecimalField(max_digits=12, decimal_places=3))
    def get_total_quantity(self, obj) -> Decimal:
        annotated = getattr(obj, "lines_total", None)
        if annotated is not None:
            return annotated
        return obj.total_quantity()


class DocumentWriteSerializer(serializers.Serializer):
    """Создание и правка черновика документа."""

    number = serializers.CharField(max_length=32, required=False, allow_blank=True)
    doc_type = serializers.ChoiceField(choices=DocumentType.choices)
    comment = serializers.CharField(required=False, allow_blank=True, default="")
    # Валидаторы модели на этом поле не сработают: сериализатор — обычный
    # Serializer, а не ModelSerializer, и Django не проверяет файлы при save().
    # Поэтому проверка типа и размера (Б8) объявлена прямо здесь.
    attachment = serializers.FileField(
        required=False,
        allow_null=True,
        validators=[validate_attachment_extension, validate_attachment_size],
    )
    lines = DocumentLineWriteSerializer(many=True)

    def validate_doc_type(self, value: str) -> str:
        if value == DocumentType.ADJUSTMENT:
            raise serializers.ValidationError(
                "Документ расхождений создаётся автоматически при завершении инвентаризации."
            )
        return value

    def validate_lines(self, value: list[dict]) -> list[dict]:
        if not value:
            raise serializers.ValidationError("Документ без строк создать нельзя.")
        return value


class DocumentTransitionSerializer(serializers.Serializer):
    """Тело запроса на проведение или отмену документа."""

    comment = serializers.CharField(required=False, allow_blank=True, default="")


class PickCellsSerializer(serializers.Serializer):
    """Запрос на предварительный подбор ячеек под расход."""

    product = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all())
    quantity = serializers.DecimalField(max_digits=12, decimal_places=3, min_value=MIN_QUANTITY)
    cell = serializers.PrimaryKeyRelatedField(
        queryset=WarehouseCell.objects.all(), required=False, allow_null=True
    )


class PickCellsResultSerializer(serializers.Serializer):
    """План подбора: из какой ячейки сколько уйдёт."""

    cell = serializers.IntegerField()
    cell_code = serializers.CharField()
    quantity = serializers.DecimalField(max_digits=12, decimal_places=3)


class InventoryLineSerializer(serializers.ModelSerializer):
    """Позиция инвентаризации с расхождением."""

    product_sku = serializers.CharField(source="product.sku", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    cell_code = serializers.CharField(source="cell.code", read_only=True)
    difference = serializers.DecimalField(
        max_digits=12, decimal_places=3, read_only=True, default=Decimal("0")
    )

    class Meta:
        model = InventoryLine
        fields = [
            "id",
            "product",
            "product_sku",
            "product_name",
            "cell",
            "cell_code",
            "expected_quantity",
            "actual_quantity",
            "difference",
        ]


class InventorySerializer(serializers.ModelSerializer):
    """Инвентаризация на чтение."""

    status_display = serializers.CharField(source="get_status_display", read_only=True)
    author_username = serializers.CharField(source="author.username", read_only=True)
    lines = InventoryLineSerializer(many=True, read_only=True)
    cells_count = serializers.SerializerMethodField()
    discrepancy_document_number = serializers.CharField(
        source="discrepancy_document.number", read_only=True, default=None
    )

    class Meta:
        model = Inventory
        fields = [
            "id",
            "number",
            "status",
            "status_display",
            "author",
            "author_username",
            "cells",
            "cells_count",
            "comment",
            "created_at",
            "started_at",
            "completed_at",
            "discrepancy_document",
            "discrepancy_document_number",
            "lines",
        ]

    @extend_schema_field(serializers.IntegerField())
    def get_cells_count(self, obj) -> int:
        return len(obj.cells.all())


class InventoryWriteSerializer(serializers.Serializer):
    """Создание инвентаризации."""

    number = serializers.CharField(max_length=32, required=False, allow_blank=True)
    cells = serializers.PrimaryKeyRelatedField(
        queryset=WarehouseCell.objects.all(), many=True, required=False
    )
    comment = serializers.CharField(required=False, allow_blank=True, default="")


class InventoryLineActualSerializer(serializers.Serializer):
    """Фактическое количество по одной позиции инвентаризации."""

    id = serializers.IntegerField()
    actual_quantity = serializers.DecimalField(
        max_digits=12, decimal_places=3, min_value=Decimal("0")
    )


class InventoryCompleteSerializer(serializers.Serializer):
    """Завершение инвентаризации: фактические количества по позициям."""

    lines = InventoryLineActualSerializer(many=True, required=False, default=list)
    comment = serializers.CharField(required=False, allow_blank=True, default="")

    def validate_lines(self, value: list[dict]) -> list[dict]:
        ids = [item["id"] for item in value]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError("Позиция указана дважды.")
        return value


class InventoryLineCreateSerializer(serializers.Serializer):
    """Ручное добавление позиции: товар найден не там, где учтён."""

    product = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all())
    cell = serializers.PrimaryKeyRelatedField(queryset=WarehouseCell.objects.all())
    actual_quantity = serializers.DecimalField(
        max_digits=12, decimal_places=3, min_value=Decimal("0"), required=False, allow_null=True
    )


class StockMovementSerializer(serializers.ModelSerializer):
    """История движения товара."""

    kind_display = serializers.CharField(source="get_kind_display", read_only=True)
    product_sku = serializers.CharField(source="product.sku", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    cell_from_code = serializers.CharField(source="cell_from.code", read_only=True, default=None)
    cell_to_code = serializers.CharField(source="cell_to.code", read_only=True, default=None)
    document_number = serializers.CharField(source="document.number", read_only=True, default=None)
    inventory_number = serializers.CharField(
        source="inventory.number", read_only=True, default=None
    )
    created_by_username = serializers.CharField(
        source="created_by.username", read_only=True, default=None
    )

    class Meta:
        model = StockMovement
        fields = [
            "id",
            "kind",
            "kind_display",
            "product",
            "product_sku",
            "product_name",
            "cell_from",
            "cell_from_code",
            "cell_to",
            "cell_to_code",
            "quantity",
            "document",
            "document_number",
            "inventory",
            "inventory_number",
            "created_by",
            "created_by_username",
            "comment",
            "created_at",
        ]


class WarehouseStatsSerializer(serializers.Serializer):
    """Сводка по складу для главного экрана."""

    products = serializers.IntegerField()
    cells = serializers.IntegerField()
    stock_positions = serializers.IntegerField()
    documents_draft = serializers.IntegerField()
    documents_posted = serializers.IntegerField()
    inventories_open = serializers.IntegerField()
    movements = serializers.IntegerField()
