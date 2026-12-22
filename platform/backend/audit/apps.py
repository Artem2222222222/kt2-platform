"""Конфигурация приложения аудита."""

from django.apps import AppConfig


class AuditConfig(AppConfig):
    """Журнал действий: подключает обработчики сигналов при старте приложения."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "audit"
    verbose_name = "Аудит действий"

    def ready(self) -> None:
        # Импорт внутри ready: обработчики должны регистрироваться после того,
        # как приложения загружены, иначе реестр моделей ещё не готов.
        from . import signals  # noqa: F401
