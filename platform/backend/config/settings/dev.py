"""Настройки окружения разработки.

DEBUG включён, хосты — только локальные, панель отладки подключена.
Порты стенда разработки: Django 8001, Postgres 5433, Mailpit 8027 —
они выбраны так, чтобы не конфликтовать с параллельно работающими
проектами лабораторных (там заняты 8000, 5432 и 8025).
"""

import sys

from .base import *  # noqa: F401,F403

DEBUG = True

ALLOWED_HOSTS = ["localhost", "127.0.0.1"]

# Vite проксирует /api в Django, но при прямом обращении к API из браузера
# (Swagger UI, browsable API) POST-запросы идут с этих источников.
# Порт Vite — 5174: 5173 занят проектом lb9, который идёт параллельно.
CSRF_TRUSTED_ORIGINS = [
    "http://localhost:8001",
    "http://127.0.0.1:8001",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
]

INTERNAL_IPS = env.list("INTERNAL_IPS", default=["127.0.0.1"])  # noqa: F405

# В контейнере запрос приходит от адреса docker-сети, а не с 127.0.0.1,
# поэтому панель показываем по признаку DEBUG: в prod её всё равно нет.
DEBUG_TOOLBAR_CONFIG = {"SHOW_TOOLBAR_CALLBACK": lambda request: DEBUG}

# Панель отладки подключается только в разработке и не ставится при запуске тестов:
# в тестах Django выключает DEBUG, и системная проверка панели на этом падает.
if "test" not in sys.argv:
    INSTALLED_APPS += ["debug_toolbar"]  # noqa: F405
    MIDDLEWARE.insert(0, "debug_toolbar.middleware.DebugToolbarMiddleware")  # noqa: F405
