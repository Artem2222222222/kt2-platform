"""Корневая конфигурация URL платформы «Склад (WMS)».

HTML-страниц у Django нет: интерфейс — отдельная SPA на React. Django отдаёт
API, схему OpenAPI, healthcheck и admin-панель для администратора.
"""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from config.health import healthz

urlpatterns = [
    # Проверка живости: её дёргает healthcheck контейнера и балансировщик.
    path("healthz/", healthz, name="healthz"),
    # Admin-панель — рабочее место администратора, остальные роли в неё не ходят.
    path("admin/", admin.site.urls),
    # Вход по логину и паролю с выдачей пары токенов и их обновление.
    path("api/auth/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    # Схема OpenAPI и Swagger UI: из схемы фронтенд генерирует типы.
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui",
    ),
    # Домен склада — основной; сотрудники и отделы остались от каркаса
    # и доступны только администратору (StrictDjangoModelPermissions).
    path("api/", include("warehouse.urls")),
    # Журнал аудита: только чтение и только администратору (Р9).
    path("api/", include("audit.urls")),
    path("api/", include("employees.urls")),
]

# В разработке runserver сам раздаёт загруженные сканы; в продакшене это делает nginx.
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

# Адреса панели отладки подключаются только когда активны dev-настройки.
if "debug_toolbar" in settings.INSTALLED_APPS:
    from debug_toolbar.toolbar import debug_toolbar_urls

    urlpatterns += debug_toolbar_urls()
