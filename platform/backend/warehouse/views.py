"""API склада (DRF).

Правила, общие для всего модуля:

* «запрещено всё, что явно не разрешено» — глобально `IsAuthenticated`, а каждый
  вьюсет объявляет свои классы прав (`HasWarehouseRole`, `IsStorekeeperOrAdmin`,
  `IsLogistOrAdmin`);
* объектный уровень — чужой документ отдаёт 404, а не 403: для кладовщика
  документа коллеги просто не существует;
* списки не делают N+1 — связи берутся `select_related`/`prefetch_related`,
  агрегаты считаются аннотацией в том же запросе (тесты с `assertNumQueries`);
* методы, которых нет в бизнес-процессе (DELETE документа, PUT инвентаризации),
  не объявлены вообще.
"""

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Prefetch, Sum
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import OpenApiParameter, OpenApiTypes, extend_schema, extend_schema_view
from rest_framework import filters as drf_filters
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from . import exports, services
from .errors import WarehouseError
from .filters import (
    DocumentFilter,
    InventoryFilter,
    ProductFilter,
    StockItemFilter,
    StockMovementFilter,
    WarehouseCellFilter,
)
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
from .permissions import (
    HasWarehouseRole,
    IsLogistOrAdmin,
    IsStorekeeperOrAdmin,
    ReadOnlyOrStorekeeper,
)
from .serializers import (
    DocumentSerializer,
    DocumentTransitionSerializer,
    DocumentWriteSerializer,
    InventoryCompleteSerializer,
    InventoryLineCreateSerializer,
    InventoryLineSerializer,
    InventorySerializer,
    InventoryWriteSerializer,
    PickCellsResultSerializer,
    PickCellsSerializer,
    ProductSerializer,
    StockItemSerializer,
    StockMovementSerializer,
    UserSerializer,
    WarehouseCellSerializer,
    WarehouseStatsSerializer,
)
from .workflow import ROLE_ADMIN, ROLE_LOGIST, has_any_role

User = get_user_model()


class StandardPagination(PageNumberPagination):
    """Постраничный вывод с настраиваемым размером страницы.

    `page_size` в адресе удобен фронтенду: таблица сама решает, сколько строк
    ей нужно, а сервер ограничивает максимум, чтобы один запрос не выгрузил базу.
    """

    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


class WarehouseViewSet(viewsets.GenericViewSet):
    """Общая основа вьюсетов склада: роли, пагинация, фильтры, поиск, сортировка."""

    permission_classes = [IsAuthenticated, HasWarehouseRole]
    pagination_class = StandardPagination
    filter_backends = [
        DjangoFilterBackend,
        drf_filters.SearchFilter,
        drf_filters.OrderingFilter,
    ]


class ExportMixin:
    """Выгрузка списка в CSV или XLSX (расширение Р4).

    Файл собирается из того же набора, что и страница списка
    (`filter_queryset(self.get_queryset())`), поэтому права, фильтры, поиск и
    сортировка в выгрузке совпадают с тем, что человек видит на экране.

    Параметр называется `export`, а не `format`: имя `format` занято DRF для
    выбора рендерера, и запрос с чужим значением падал бы с 404 раньше, чем
    доходит до представления.
    """

    export_stem = "export"
    export_title = "Выгрузка"
    export_builder = None  # заполняется наследником: функция «заголовок + строки»

    @extend_schema(
        parameters=[
            OpenApiParameter(
                name="export",
                type=OpenApiTypes.STR,
                enum=list(exports.EXPORT_FORMATS),
                description="Формат файла: csv (по умолчанию) или xlsx",
            )
        ],
        responses={200: OpenApiTypes.BINARY},
        summary="Выгрузить список в файл",
    )
    @action(detail=False, methods=["get"], url_path="export")
    def export(self, request):
        """Отдаёт файл с текущим отбором: CSV или XLSX."""
        queryset = self.filter_queryset(self.get_queryset())
        header, rows = self.export_builder(queryset)
        return exports.export_response(
            export_format=request.query_params.get("export", exports.CSV),
            stem=self.export_stem,
            title=self.export_title,
            header=header,
            rows=rows,
        )


# --------------------------------------------------------------------------- #
# Справочники
# --------------------------------------------------------------------------- #


@extend_schema_view(
    list=extend_schema(summary="Список товаров"),
    retrieve=extend_schema(summary="Карточка товара"),
    create=extend_schema(summary="Создать товар (кладовщик, администратор)"),
    update=extend_schema(summary="Изменить товар (кладовщик, администратор)"),
    partial_update=extend_schema(summary="Частично изменить товар"),
    destroy=extend_schema(summary="Удалить товар (кладовщик, администратор)"),
)
class ProductViewSet(WarehouseViewSet, viewsets.ModelViewSet):
    """Товары: читают все роли склада, меняют кладовщик и администратор."""

    serializer_class = ProductSerializer
    filterset_class = ProductFilter
    search_fields = ["sku", "name", "description"]
    ordering_fields = ["sku", "name", "unit", "created_at"]
    ordering = ["sku"]
    permission_classes = [IsAuthenticated, ReadOnlyOrStorekeeper]

    def get_queryset(self):
        # total_quantity считается аннотацией: иначе на каждый товар в списке
        # ушёл бы отдельный запрос за суммой остатков.
        return Product.objects.annotate(stock_total=Sum("stock_items__quantity"))


@extend_schema_view(
    list=extend_schema(summary="Список ячеек хранения"),
    retrieve=extend_schema(summary="Карточка ячейки"),
    create=extend_schema(summary="Создать ячейку (кладовщик, администратор)"),
    update=extend_schema(summary="Изменить ячейку (кладовщик, администратор)"),
    partial_update=extend_schema(summary="Частично изменить ячейку"),
    destroy=extend_schema(summary="Удалить ячейку (кладовщик, администратор)"),
)
class WarehouseCellViewSet(WarehouseViewSet, viewsets.ModelViewSet):
    """Ячейки хранения: читают все роли, меняют кладовщик и администратор."""

    serializer_class = WarehouseCellSerializer
    filterset_class = WarehouseCellFilter
    search_fields = ["code", "zone"]
    ordering_fields = ["code", "zone", "capacity", "created_at"]
    ordering = ["zone", "code"]
    permission_classes = [IsAuthenticated, ReadOnlyOrStorekeeper]

    def get_queryset(self):
        return WarehouseCell.objects.annotate(stock_total=Sum("stock_items__quantity"))


@extend_schema_view(
    list=extend_schema(summary="Остатки по ячейкам"),
    retrieve=extend_schema(summary="Остаток товара в ячейке"),
)
class StockItemViewSet(ExportMixin, WarehouseViewSet, viewsets.ReadOnlyModelViewSet):
    """Остатки: только чтение. Меняются исключительно проведением документов."""

    serializer_class = StockItemSerializer
    filterset_class = StockItemFilter
    search_fields = ["product__sku", "product__name", "cell__code", "cell__zone"]
    ordering_fields = ["quantity", "updated_at", "product__sku", "cell__code"]
    ordering = ["product__sku", "cell__code"]
    export_stem = "stock"
    export_title = "Остатки"
    export_builder = staticmethod(exports.stock_rows)

    def get_queryset(self):
        return StockItem.objects.select_related("product", "cell")


# --------------------------------------------------------------------------- #
# Документы
# --------------------------------------------------------------------------- #


@extend_schema_view(
    list=extend_schema(summary="Список документов"),
    retrieve=extend_schema(summary="Карточка документа"),
    create=extend_schema(summary="Создать черновик документа (кладовщик, администратор)"),
    update=extend_schema(summary="Изменить черновик документа"),
    partial_update=extend_schema(summary="Частично изменить черновик документа"),
)
class DocumentViewSet(
    ExportMixin,
    WarehouseViewSet,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """Документы прихода и расхода.

    Кладовщик видит только свои документы — чужой отдаёт 404. Логист и
    администратор видят все: логисту нужно отменять документы кладовщиков.
    Метода DELETE нет: документ не удаляют, а отменяют.
    """

    filterset_class = DocumentFilter
    search_fields = ["number", "comment"]
    ordering_fields = ["created_at", "number", "status", "doc_type", "posted_at"]
    ordering = ["-created_at", "-pk"]
    export_stem = "documents"
    export_title = "Документы"
    export_builder = staticmethod(exports.document_rows)

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return DocumentWriteSerializer
        return DocumentSerializer

    def get_permissions(self):
        """Заводить и править черновики может только кладовщик или администратор.

        Логист документы не создаёт: его роль — планирование и отмена. Проверка
        стоит здесь, а не только в автомате, чтобы чужая роль получала 403
        (нет права на действие), а не 400 (недопустимый переход).
        """
        if self.action in {"create", "update", "partial_update"}:
            return [IsAuthenticated(), IsStorekeeperOrAdmin()]
        return super().get_permissions()

    def get_queryset(self):
        # Генератор схемы обращается к вьюсету с анонимным «поддельным» запросом:
        # фильтр по автору на нём упал бы, и схема осталась бы без типа объекта.
        if getattr(self, "swagger_fake_view", False):
            return Document.objects.none()
        queryset = (
            Document.objects.select_related("author")
            .annotate(lines_total=Sum("lines__quantity"))
            .prefetch_related(
                Prefetch("lines", queryset=DocumentLine.objects.select_related("product", "cell")),
                Prefetch(
                    "history",
                    queryset=DocumentStatusLog.objects.select_related("changed_by"),
                ),
            )
        )
        if has_any_role(self.request.user, ROLE_LOGIST, ROLE_ADMIN):
            return queryset
        # Объектный уровень: чужого документа для кладовщика не существует.
        return queryset.filter(author=self.request.user)

    def create(self, request, *args, **kwargs):
        data = DocumentWriteSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            document = services.create_document(
                doc_type=data.validated_data["doc_type"],
                author=request.user,
                lines=data.validated_data["lines"],
                comment=data.validated_data.get("comment", ""),
                number=data.validated_data.get("number", ""),
                attachment=data.validated_data.get("attachment"),
            )
        except WarehouseError as error:
            # Ошибка бизнес-правила — 400 с текстом, а не 500.
            raise serializers.ValidationError({"detail": str(error)}) from error
        serializer = DocumentSerializer(document, context=self.get_serializer_context())
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        document = self.get_object()
        data = DocumentWriteSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        if data.validated_data["doc_type"] != document.doc_type:
            raise serializers.ValidationError(
                {"doc_type": "Тип документа изменить нельзя: создайте новый документ."}
            )
        try:
            document = services.update_document(
                document,
                lines=data.validated_data["lines"],
                comment=data.validated_data.get("comment", ""),
                attachment=data.validated_data.get("attachment"),
            )
        except WarehouseError as error:
            raise serializers.ValidationError({"detail": str(error)}) from error
        serializer = DocumentSerializer(document, context=self.get_serializer_context())
        return Response(serializer.data)

    @extend_schema(
        summary="Провести документ (кладовщик, администратор)",
        request=DocumentTransitionSerializer,
        responses={200: DocumentSerializer},
    )
    @action(
        detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsStorekeeperOrAdmin]
    )
    def post(self, request, pk=None):
        """Провести: приход увеличивает остатки, расход списывает с подбором ячеек."""
        data = DocumentTransitionSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            document = services.post_document(
                self.get_object(),
                user=request.user,
                comment=data.validated_data.get("comment", ""),
            )
        except WarehouseError as error:
            raise serializers.ValidationError({"detail": str(error)}) from error
        serializer = DocumentSerializer(document, context=self.get_serializer_context())
        return Response(serializer.data)

    @extend_schema(
        summary="Отменить документ (логист, администратор)",
        request=DocumentTransitionSerializer,
        responses={200: DocumentSerializer},
    )
    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsLogistOrAdmin])
    def cancel(self, request, pk=None):
        """Отменить. Отмена проведённого документа возвращает остатки."""
        data = DocumentTransitionSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            document = services.cancel_document(
                self.get_object(),
                user=request.user,
                comment=data.validated_data.get("comment", ""),
            )
        except WarehouseError as error:
            raise serializers.ValidationError({"detail": str(error)}) from error
        serializer = DocumentSerializer(document, context=self.get_serializer_context())
        return Response(serializer.data)

    @extend_schema(
        summary="Предварительный подбор ячеек под расход",
        request=PickCellsSerializer,
        responses={200: PickCellsResultSerializer(many=True)},
    )
    @action(detail=False, methods=["post"], url_path="pick-cells")
    def pick_cells(self, request):
        """Показать, из каких ячеек уйдёт товар, ничего не меняя.

        Порядок — по возрастанию остатка: сначала освобождаются ячейки,
        где товара меньше всего.
        """
        data = PickCellsSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            plan = services.pick_cells(
                data.validated_data["product"],
                data.validated_data["quantity"],
                preferred_cell=data.validated_data.get("cell"),
            )
        except WarehouseError as error:
            raise serializers.ValidationError({"detail": str(error)}) from error
        return Response(
            [
                {
                    "cell": item["cell"].pk,
                    "cell_code": item["cell"].code,
                    "quantity": item["quantity"],
                }
                for item in plan
            ]
        )

    @extend_schema(
        responses={200: OpenApiTypes.BINARY},
        summary="Печатная форма документа",
        description=(
            "Сервер отдаёт готовую HTML-страницу с позициями, историей статусов "
            "и местом для подписей; браузер печатает её в PDF."
        ),
    )
    @action(detail=True, methods=["get"], url_path="print")
    def print_form(self, request, pk=None):
        """Печатная форма карточки: чужой документ отдаёт 404, как и карточка."""
        return exports.document_print_response(self.get_object())


# --------------------------------------------------------------------------- #
# Инвентаризация
# --------------------------------------------------------------------------- #


@extend_schema_view(
    list=extend_schema(summary="Список инвентаризаций"),
    retrieve=extend_schema(summary="Карточка инвентаризации"),
    create=extend_schema(summary="Создать инвентаризацию (кладовщик, администратор)"),
)
class InventoryViewSet(
    WarehouseViewSet,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    """Инвентаризация: подсчёт факта, документ расхождений и корректировка остатков."""

    filterset_class = InventoryFilter
    search_fields = ["number", "comment"]
    ordering_fields = ["created_at", "number", "status", "completed_at"]
    ordering = ["-created_at", "-pk"]

    def get_serializer_class(self):
        if self.action == "create":
            return InventoryWriteSerializer
        if self.action == "complete":
            return InventoryCompleteSerializer
        if self.action == "add_line":
            return InventoryLineCreateSerializer
        return InventorySerializer

    def get_permissions(self):
        """Создавать инвентаризацию может кладовщик или администратор."""
        if self.action == "create":
            return [IsAuthenticated(), IsStorekeeperOrAdmin()]
        return super().get_permissions()

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Inventory.objects.none()
        queryset = Inventory.objects.select_related(
            "author", "discrepancy_document"
        ).prefetch_related(
            "cells",
            Prefetch(
                "lines",
                queryset=InventoryLine.objects.select_related("product", "cell"),
            ),
        )
        if has_any_role(self.request.user, ROLE_LOGIST, ROLE_ADMIN):
            return queryset
        return queryset.filter(author=self.request.user)

    def create(self, request, *args, **kwargs):
        data = InventoryWriteSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        cells = data.validated_data.get("cells") or []
        inventory = Inventory.objects.create(
            number=(data.validated_data.get("number") or "").strip()
            or services.next_inventory_number(),
            author=request.user,
            comment=data.validated_data.get("comment", ""),
        )
        if cells:
            inventory.cells.set(cells)
        serializer = InventorySerializer(inventory, context=self.get_serializer_context())
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @extend_schema(
        summary="Начать инвентаризацию",
        request=None,
        responses={200: InventorySerializer},
    )
    @action(
        detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsStorekeeperOrAdmin]
    )
    def start(self, request, pk=None):
        """Зафиксировать учётные количества по позициям и перейти в статус «идёт подсчёт»."""
        try:
            inventory = services.start_inventory(self.get_object(), user=request.user)
        except WarehouseError as error:
            raise serializers.ValidationError({"detail": str(error)}) from error
        serializer = InventorySerializer(inventory, context=self.get_serializer_context())
        return Response(serializer.data)

    @extend_schema(
        summary="Завершить инвентаризацию",
        request=InventoryCompleteSerializer,
        responses={200: InventorySerializer},
    )
    @action(
        detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsStorekeeperOrAdmin]
    )
    def complete(self, request, pk=None):
        """Ввести фактические количества: остатки корректируются, создаётся документ расхождений."""
        data = InventoryCompleteSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        actuals = {
            item["id"]: item["actual_quantity"] for item in data.validated_data.get("lines", [])
        }
        try:
            inventory = services.complete_inventory(
                self.get_object(),
                user=request.user,
                actuals=actuals,
                comment=data.validated_data.get("comment", ""),
            )
        except WarehouseError as error:
            raise serializers.ValidationError({"detail": str(error)}) from error
        serializer = InventorySerializer(inventory, context=self.get_serializer_context())
        return Response(serializer.data)

    @extend_schema(
        summary="Отменить инвентаризацию (логист, администратор)",
        request=DocumentTransitionSerializer,
        responses={200: InventorySerializer},
    )
    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsLogistOrAdmin])
    def cancel(self, request, pk=None):
        data = DocumentTransitionSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            inventory = services.cancel_inventory(
                self.get_object(),
                user=request.user,
                comment=data.validated_data.get("comment", ""),
            )
        except WarehouseError as error:
            raise serializers.ValidationError({"detail": str(error)}) from error
        serializer = InventorySerializer(inventory, context=self.get_serializer_context())
        return Response(serializer.data)

    @extend_schema(
        summary="Добавить позицию в инвентаризацию",
        request=InventoryLineCreateSerializer,
        responses={201: InventoryLineSerializer},
    )
    @action(
        detail=True,
        methods=["post"],
        url_path="lines",
        permission_classes=[IsAuthenticated, IsStorekeeperOrAdmin],
    )
    def add_line(self, request, pk=None):
        """Добавить позицию вручную — для товара, найденного не там, где он учтён."""
        inventory = self.get_object()
        data = InventoryLineCreateSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            line = services.add_inventory_line(
                inventory,
                product=data.validated_data["product"],
                cell=data.validated_data["cell"],
                actual=data.validated_data.get("actual_quantity"),
            )
        except WarehouseError as error:
            raise serializers.ValidationError({"detail": str(error)}) from error
        return Response(InventoryLineSerializer(line).data, status=status.HTTP_201_CREATED)


# --------------------------------------------------------------------------- #
# История движения товара
# --------------------------------------------------------------------------- #


@extend_schema_view(
    list=extend_schema(summary="История движения товара"),
    retrieve=extend_schema(summary="Одно движение товара"),
)
class StockMovementViewSet(ExportMixin, WarehouseViewSet, viewsets.ReadOnlyModelViewSet):
    """История движения: кто, когда, что, откуда, куда и сколько.

    Только чтение и без объектного ограничения: история склада общая, её
    смотрят все роли — иначе кладовщик не увидит, кто израсходовал его товар.
    """

    serializer_class = StockMovementSerializer
    filterset_class = StockMovementFilter
    search_fields = ["product__sku", "product__name", "comment", "document__number"]
    ordering_fields = ["created_at", "quantity", "kind"]
    ordering = ["-created_at", "-pk"]
    export_stem = "movements"
    export_title = "Движения"
    export_builder = staticmethod(exports.movement_rows)

    def get_queryset(self):
        return StockMovement.objects.select_related(
            "product", "cell_from", "cell_to", "document", "inventory", "created_by"
        )


# --------------------------------------------------------------------------- #
# Текущий пользователь
# --------------------------------------------------------------------------- #


class MeView(APIView):
    """Кто я и какие у меня роли — фронтенд строит меню по этому ответу."""

    permission_classes = [IsAuthenticated]

    @extend_schema(summary="Текущий пользователь и его роли", responses={200: UserSerializer})
    def get(self, request):
        return Response(UserSerializer(request.user).data)


class WarehouseStatsView(APIView):
    """Сводка для главного экрана: сколько товаров, ячеек, документов и движений."""

    permission_classes = [IsAuthenticated, HasWarehouseRole]

    @extend_schema(
        summary="Сводка по складу",
        responses={200: WarehouseStatsSerializer},
    )
    def get(self, request):
        return Response(
            {
                "products": Product.objects.count(),
                "cells": WarehouseCell.objects.count(),
                "stock_positions": StockItem.objects.filter(quantity__gt=Decimal("0")).count(),
                "documents_draft": Document.objects.filter(status="draft").count(),
                "documents_posted": Document.objects.filter(status="posted").count(),
                "inventories_open": Inventory.objects.exclude(status="completed").count(),
                "movements": StockMovement.objects.count(),
            }
        )
