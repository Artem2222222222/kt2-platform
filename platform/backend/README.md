# Бэкенд платформы «Склад (WMS)»

Django 6 + DRF. Полное описание платформы, роли, сценарии, диаграммы и таблица
эндпоинтов — в [README репозитория](../../README.md). Здесь только то, что нужно
при работе внутри каталога.

## Что внутри

```
config/       настройки base/dev/prod/test, urls, healthz, версия приложения
accounts/     своя модель пользователя (AUTH_USER_MODEL = accounts.User)
employees/    справочник сотрудников и отделов (остался от каркаса)
warehouse/    домен склада
docker/       entrypoint и конфигурация gunicorn для прод-образа
requirements/ base.txt и dev.txt
```

`warehouse/`:

| Файл | Назначение |
|---|---|
| `enums.py` | перечисления: статусы, типы, единицы измерения, причины движения |
| `workflow.py` | автомат статусов и роли — единственное место с правилами переходов |
| `models.py` | девять моделей и ограничения уровня базы |
| `services.py` | транзакционные операции: проведение, отмена, инвентаризация |
| `permissions.py` | классы прав по ролям |
| `serializers.py`, `filters.py`, `views.py`, `urls.py` | API |
| `validators.py` | проверка типа и размера вложений |
| `admin.py` | admin-панель администратора |
| `management/commands/` | `setup_groups`, `seed_demo` |
| `tests/` | тесты: модели, автомат, сервисы, API, списки, seed |

## Настройки

| Модуль | Когда используется |
|---|---|
| `config.settings.base` | общее: приложения, DRF, JWT, схема OpenAPI, логирование |
| `config.settings.dev` | локальная разработка: `DEBUG`, панель отладки, доверенные источники CSRF |
| `config.settings.prod` | стенд: HTTPS-заголовки, HSTS, SMTP |
| `config.settings.test` | тесты: быстрый хешер паролей, временный `MEDIA_ROOT` |

Секретов в репозитории нет. Django читает `platform/.env` (тот же файл, что и
docker compose) и, если он есть, свой `backend/.env` — он перекрывает общий.

Переменные: `SECRET_KEY`, `DATABASE_URL`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`,
`DB_CONN_MAX_AGE`, `JWT_ACCESS_MINUTES`, `JWT_REFRESH_DAYS`,
`WAREHOUSE_ATTACHMENT_MAX_MB`, `EMAIL_HOST`, `EMAIL_PORT`, `LOG_LEVEL`,
`POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST_PORT`.
Примеры — в `platform/.env.example`.

## Команды

```bash
# из platform/ (через контейнеры)
docker compose exec web python manage.py migrate
docker compose exec web python manage.py setup_groups
docker compose exec web python manage.py seed_demo
docker compose exec web python manage.py test --settings=config.settings.test

# из platform/backend (в venv)
python manage.py test --settings=config.settings.test
python -m coverage run --source=. manage.py test --settings=config.settings.test
python -m coverage report
python manage.py spectacular --validate --settings=config.settings.test
python manage.py check --deploy --settings=config.settings.prod
```

Версия приложения — в `config/__init__.py`. Она обязана совпадать с тегом Git
`vX.Y.Z`: её отдаёт `/healthz/`, и по ней видно, что именно развёрнуто.

## Тесты

171 тест, покрытие 98 %. Настройки `coverage` — в `pyproject.toml`; миграции,
тесты и настройки в процент не входят. Линт и формат — `ruff`
(`pre-commit run --all-files` из корня репозитория).
