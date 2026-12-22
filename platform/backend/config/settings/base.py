"""
Настройки Django для платформы «Склад (WMS)» — контрольная точка №2, вариант 2.

Общие настройки для всех окружений. Отличия — в dev.py, prod.py и test.py.
Секретов в файле нет: всё, что секретно, приходит из переменных окружения,
локально — из `.env`, который в репозиторий не попадает.
"""

from datetime import timedelta
from pathlib import Path

import environ

from config import __version__

# Build paths inside the project like this: BASE_DIR / 'subdir'.
# Файл лежит на уровень глубже (config/settings/base.py), поэтому родительских уровней три.
BASE_DIR = Path(__file__).resolve().parent.parent.parent

# 12-factor: значения приходят из окружения, .env читается только локально.
# Файл один на всю платформу — platform/.env: его же подставляет docker compose
# в переменные сервисов. Свой backend/.env (если он есть) читается первым и
# перекрывает общий: read_env не затирает уже установленные переменные.
env = environ.Env()
environ.Env.read_env(BASE_DIR / ".env")
environ.Env.read_env(BASE_DIR.parent / ".env")


# Quick-start development settings - unsuitable for production
# See https://docs.djangoproject.com/en/6.1/howto/deployment/checklist/

# Ключ только из окружения: в истории Git он уже скомпрометирован.
SECRET_KEY = env("SECRET_KEY")

# В общих настройках безопасное значение, разработка включает DEBUG в dev.py.
DEBUG = False

# Пустой список здесь — тоже безопасный дефолт: dev.py разрешает localhost,
# prod.py берёт реальные домены из переменной ALLOWED_HOSTS.
ALLOWED_HOSTS = []


# Application definition

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.postgres",
    "rest_framework",
    "django_filters",
    "drf_spectacular",
    # Доменные приложения платформы.
    "employees",
    "accounts",
    "warehouse",
    # Аудит действий (Р9): журнал «кто, что и когда изменил».
    "audit",
]

# На пользователя ссылаемся только через эту настройку или get_user_model().
AUTH_USER_MODEL = "accounts.User"

# Интерфейс только на React, HTML-страниц у Django нет. Единственная страница
# входа — вход в admin-панель, куда пускает только администратор.
LOGIN_URL = "/admin/login/"
LOGIN_REDIRECT_URL = "/admin/"
LOGOUT_REDIRECT_URL = "/admin/login/"

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    # После аутентификации: аудит берёт автора изменения из request.user.
    "audit.middleware.AuditActorMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

# API по умолчанию закрыто: «запрещено всё, что явно не разрешено».
# AllowAny — дефолт DRF, именно его здесь и убираем: каждый вьюсет объявляет
# свои права явно, а забытый вьюсет окажется закрытым, а не открытым.
REST_FRAMEWORK = {
    # Порядок классов важен: первый задаёт заголовок WWW-Authenticate для анонима,
    # поэтому анонимный запрос получает 401 (нужен токен), а не 403.
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
        # Сессия оставлена, чтобы browsable API в браузере работал под входом в admin.
        "rest_framework.authentication.SessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    # Схема OpenAPI: из неё фронтенд генерирует типы (лабораторная №8).
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    # Глобальная пагинация API: списки отдаются страницами с count/next/previous/results.
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
    # Количества — это числа, а не строки: DRF по умолчанию превращает Decimal
    # в строку, и фронтенд получал бы "12.000" там, где ждёт 12.
    "COERCE_DECIMAL_TO_STRING": False,
}

# Сроки жизни токенов: короче access — безопаснее, но чаще обновлять.
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=env.int("JWT_ACCESS_MINUTES", default=15)),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=env.int("JWT_REFRESH_DAYS", default=7)),
}

SPECTACULAR_SETTINGS = {
    "TITLE": "WMS — складская платформа (КТ-2, вариант 2)",
    "DESCRIPTION": (
        "API склада: товары, ячейки хранения, остатки, документы прихода и расхода, "
        "инвентаризация и история движения товара.\n\n"
        "Роли: кладовщик, логист, администратор. Авторизация — JWT: получите пару "
        "токенов на `POST /api/auth/token/` и передавайте access в заголовке "
        "`Authorization: Bearer <access>`.\n\n"
        "Документ живёт по автомату «черновик → проведён → отменён». Список "
        "доступных текущему пользователю переходов приходит в поле "
        "`allowed_transitions` карточки документа."
    ),
    "VERSION": __version__,
    # Сам эндпоинт схемы в схему не включаем: иначе он попадает в описание API.
    "SERVE_INCLUDE_SCHEMA": False,
    "COMPONENT_SPLIT_REQUEST": True,
    "SWAGGER_UI_SETTINGS": {"persistAuthorization": True, "displayRequestDuration": True},
    "SORT_OPERATIONS": False,
    # Имена перечислений заданы явно: без этого drf-spectacular нумерует
    # одноимённые наборы («status» у документа и у инвентаризации) и выдаёт
    # предупреждения о коллизии, а `spectacular --validate` должен быть чистым.
    "ENUM_NAME_OVERRIDES": {
        "DocumentStatusEnum": "warehouse.enums.DocumentStatus.choices",
        "DocumentTypeEnum": "warehouse.enums.DocumentType.choices",
        "InventoryStatusEnum": "warehouse.enums.InventoryStatus.choices",
        "MovementKindEnum": "warehouse.enums.MovementKind.choices",
        "ProductUnitEnum": "warehouse.enums.ProductUnit.choices",
        "LineDirectionEnum": "warehouse.enums.LineDirection.choices",
    },
}


# Database
# https://docs.djangoproject.com/en/6.1/ref/settings/#databases

DATABASES = {
    "default": env.db("DATABASE_URL"),
}
DATABASES["default"]["CONN_MAX_AGE"] = env.int("DB_CONN_MAX_AGE", default=60)


# Password validation
# https://docs.djangoproject.com/en/6.1/ref/settings/#auth-password-validators

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]


# Internationalization
# https://docs.djangoproject.com/en/6.1/topics/i18n/

LANGUAGE_CODE = "ru-ru"

TIME_ZONE = "Asia/Novosibirsk"

USE_I18N = True

USE_TZ = True


# Static files (CSS, JavaScript, Images)
# https://docs.djangoproject.com/en/6.1/howto/static-files/

STATIC_URL = "static/"

# Куда collectstatic складывает файлы для отдачи через nginx. В контейнере это
# общий с nginx volume, поэтому путь фиксированный и не зависит от DEBUG.
STATIC_ROOT = BASE_DIR / "staticfiles"

# Загруженные пользователем файлы: сканы накладных, приложенные к документам.
# Без MEDIA_ROOT Django складывал бы их в корень проекта.
MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"

# Загрузка файлов (Б8): тип и размер проверяются на сервере, а не только в браузере.
WAREHOUSE_ATTACHMENT_MAX_MB = env.int("WAREHOUSE_ATTACHMENT_MAX_MB", default=5)


# Email
# https://docs.djangoproject.com/en/6.1/topics/email/#topic-email-configuration

MAILERS = {
    "default": {
        "BACKEND": "django.core.mail.backends.smtp.EmailBackend",
        "OPTIONS": {
            "host": env("EMAIL_HOST", default="localhost"),
            "port": env.int("EMAIL_PORT", default=1025),
        },
    },
}
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", default="Склад <wms@example.com>")


# Логирование. Уровень приложения меняется переменной LOG_LEVEL без правки кода.
LOG_LEVEL = env("LOG_LEVEL", default="INFO")

LOGGING = {
    "version": 1,
    # Не отключаем логгеры, созданные до применения конфигурации:
    # иначе пропадёт часть сообщений самого Django.
    "disable_existing_loggers": False,
    "formatters": {
        "verbose": {
            "format": "{asctime} [{levelname}] {name}: {message}",
            "style": "{",
        },
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "verbose",
        },
    },
    # root — всё, что не описано явно: сторонние библиотеки, уровень отсекает их шум.
    "root": {"handlers": ["console"], "level": "WARNING"},
    "loggers": {
        "django": {"handlers": ["console"], "level": "INFO", "propagate": False},
        # propagate=False: иначе то же сообщение напечатает и root.
        "employees": {"handlers": ["console"], "level": LOG_LEVEL, "propagate": False},
        "audit": {"handlers": ["console"], "level": LOG_LEVEL, "propagate": False},
        # Проведение документов и инвентаризация пишут сюда: по логу видно,
        # кто и когда изменил остатки.
        "warehouse": {"handlers": ["console"], "level": LOG_LEVEL, "propagate": False},
    },
}
