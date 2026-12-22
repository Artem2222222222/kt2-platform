"""Admin-панель склада.

По методичке admin остаётся рабочим местом администратора. Остальные роли в нём
не работают: доменные операции идут через API, а не через формы админки.
Поэтому статус документа и остатки здесь только для чтения — их меняет сервис,
а не ручная правка строки в таблице.
"""

from django.contrib import admin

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


class DocumentLineInline(admin.TabularInline):
    model = DocumentLine
    extra = 0
    autocomplete_fields = ["product", "cell"]


class DocumentStatusLogInline(admin.TabularInline):
    model = DocumentStatusLog
    extra = 0
    can_delete = False
    readonly_fields = ["from_status", "to_status", "changed_by", "comment", "created_at"]

    def has_add_permission(self, request, obj=None):
        # Журнал пишет автомат статусов, руками в него не добавляют.
        return False


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["sku", "name", "unit", "is_active"]
    list_filter = ["unit", "is_active"]
    search_fields = ["sku", "name"]


@admin.register(WarehouseCell)
class WarehouseCellAdmin(admin.ModelAdmin):
    list_display = ["code", "zone", "capacity", "is_active"]
    list_filter = ["zone", "is_active"]
    search_fields = ["code", "zone"]


@admin.register(StockItem)
class StockItemAdmin(admin.ModelAdmin):
    list_display = ["product", "cell", "quantity", "updated_at"]
    list_filter = ["cell__zone"]
    search_fields = ["product__sku", "product__name", "cell__code"]
    list_select_related = ["product", "cell"]
    readonly_fields = ["updated_at"]

    def has_add_permission(self, request):
        # Остаток появляется только проведением документа: иначе история
        # движения товара перестала бы сходиться с остатками.
        return False


@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    list_display = ["number", "doc_type", "status", "author", "created_at", "posted_at"]
    list_filter = ["doc_type", "status"]
    search_fields = ["number", "comment"]
    date_hierarchy = "created_at"
    list_select_related = ["author"]
    inlines = [DocumentLineInline, DocumentStatusLogInline]
    readonly_fields = ["status", "posted_at", "cancelled_at", "created_at"]

    def has_delete_permission(self, request, obj=None):
        # Документ не удаляют, а отменяют: удаление разошлось бы с историей.
        return False


@admin.register(Inventory)
class InventoryAdmin(admin.ModelAdmin):
    list_display = ["number", "status", "author", "created_at", "completed_at"]
    list_filter = ["status"]
    search_fields = ["number", "comment"]
    list_select_related = ["author", "discrepancy_document"]
    filter_horizontal = ["cells"]
    readonly_fields = ["status", "started_at", "completed_at", "discrepancy_document"]


@admin.register(InventoryLine)
class InventoryLineAdmin(admin.ModelAdmin):
    list_display = ["inventory", "product", "cell", "expected_quantity", "actual_quantity"]
    list_select_related = ["inventory", "product", "cell"]
    search_fields = ["product__sku", "cell__code"]


@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    list_display = ["created_at", "kind", "product", "cell_from", "cell_to", "quantity"]
    list_filter = ["kind"]
    search_fields = ["product__sku", "comment", "document__number"]
    date_hierarchy = "created_at"
    list_select_related = ["product", "cell_from", "cell_to", "document", "created_by"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        # История неизменяема: это аудит движения товара.
        return False
