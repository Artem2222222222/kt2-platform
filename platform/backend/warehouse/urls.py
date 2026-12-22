"""Маршруты API склада.

`SimpleRouter`, а не `DefaultRouter`: корневой эндпоинт `/api/` уже отдаёт
роутер сотрудников, второй был бы дублем.
"""

from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import (
    DocumentViewSet,
    InventoryViewSet,
    MeView,
    ProductViewSet,
    StockItemViewSet,
    StockMovementViewSet,
    WarehouseCellViewSet,
    WarehouseStatsView,
)

router = SimpleRouter()
router.register("products", ProductViewSet, basename="product")
router.register("cells", WarehouseCellViewSet, basename="cell")
router.register("stock", StockItemViewSet, basename="stockitem")
router.register("documents", DocumentViewSet, basename="document")
router.register("inventories", InventoryViewSet, basename="inventory")
router.register("movements", StockMovementViewSet, basename="movement")

urlpatterns = [
    # Кто я и какие у меня роли: по этому ответу фронтенд строит меню.
    path("auth/me/", MeView.as_view(), name="me"),
    path("warehouse/stats/", WarehouseStatsView.as_view(), name="warehouse-stats"),
    *router.urls,
]
