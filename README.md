# WMS — складская платформа (КТ-2, вариант 2)

Корпоративная мини-ИС «Склад (WMS)»: товары, ячейки хранения, остатки, документы
прихода и расхода, инвентаризация и история движения товара.

Репозиторий — платформа из трёх частей:

```
platform/
├── backend/          Django 6 + DRF: модели, сервисы, права, API, тесты
├── frontend/         React 19 + TypeScript: SPA для всех ролей
├── nginx/            конфигурация прод-стенда
├── docker-compose.yml        окружение разработки (db, web, mailpit, frontend)
├── docker-compose.prod.yml   стенд: postgres, migrate, web (gunicorn), nginx (SPA + /api, HTTPS)
├── .env.example, .env.prod.example
└── README.md, CHANGELOG.md, AI_LOG.md
```

Интерфейс — только React. Admin-панель Django остаётся рабочим местом
администратора; остальные роли в ней не работают.

## Роли

| Роль | Что делает |
|---|---|
| **Кладовщик** | ведёт справочники товаров и ячеек, создаёт и правит черновики документов, **проводит** документы, ведёт инвентаризацию |
| **Логист** | смотрит все документы и остатки, **отменяет** документы и инвентаризации, планирует подбор ячеек |
| **Администратор** | всё, что умеют обе роли, плюс admin-панель и справочник сотрудников |

Роли — это группы Django (`Кладовщик`, `Логист`, `Администратор`), их создаёт
команда `setup_groups`. Пользователь без роли к API склада не допускается (403).

### 12 сценариев «Роль может…»

| № | Роль | Сценарий |
|---|---|---|
| 1 | Кладовщик | найти товар по артикулу и посмотреть, в каких ячейках он лежит |
| 2 | Кладовщик | создать черновик прихода и указать ячейку для каждой строки |
| 3 | Кладовщик | приложить скан накладной к документу (проверка типа и размера на сервере) |
| 4 | Кладовщик | провести приход — остатки в ячейках вырастут одной транзакцией |
| 5 | Кладовщик | создать расход, не выбирая ячейку: сервис подберёт её сам, начиная с ячейки с меньшим остатком |
| 6 | Кладовщик | увидеть понятный отказ, если товара не хватает, и убедиться, что остатки не изменились |
| 7 | Кладовщик | начать инвентаризацию по выбранным ячейкам и ввести фактические количества |
| 8 | Кладовщик | завершить инвентаризацию и получить документ расхождений |
| 9 | Логист | посмотреть все документы всех кладовщиков и отфильтровать их по типу и статусу |
| 10 | Логист | отменить проведённый документ — товар вернётся ровно в те ячейки, откуда ушёл |
| 11 | Логист | посмотреть историю движения товара: кто, когда, откуда, куда и сколько |
| 12 | Администратор | завести пользователя и выдать ему роль в admin-панели, посмотреть сводку по складу |

## Автомат состояний документа

```mermaid
stateDiagram-v2
    [*] --> Черновик : создать документ
    Черновик --> Проведён : провести<br/>Кладовщик, Администратор
    Черновик --> Отменён : отменить<br/>Логист, Администратор
    Проведён --> Отменён : отменить<br/>Логист, Администратор
    Отменён --> [*]
```

Правила живут в одном месте — `platform/backend/warehouse/workflow.py`:

```python
TRANSITIONS = {
    DocumentStatus.DRAFT: {
        DocumentStatus.POSTED: {ROLE_STOREKEEPER, ROLE_ADMIN},
        DocumentStatus.CANCELLED: {ROLE_LOGIST, ROLE_ADMIN},
    },
    DocumentStatus.POSTED: {
        DocumentStatus.CANCELLED: {ROLE_LOGIST, ROLE_ADMIN},
    },
    DocumentStatus.CANCELLED: {},
}
```

Каждый переход пишется в журнал `DocumentStatusLog`: кто, когда, из какого
статуса в какой и с каким комментарием. API отдаёт карточке документа поле
`allowed_transitions` — список статусов, доступных **текущему** пользователю.
Фронтенд рисует кнопки по этому полю, а не по своей копии правил.

Отказ различается по причине: недопустимый переход — 400 с текстом, действие
чужой роли — 403, чужой объект — 404.

## Модель данных

```mermaid
erDiagram
    Product ||--o{ StockItem : "лежит"
    WarehouseCell ||--o{ StockItem : "хранит"
    Product ||--o{ DocumentLine : "строка"
    WarehouseCell ||--o{ DocumentLine : "ячейка"
    Document ||--o{ DocumentLine : "состоит из"
    Document ||--o{ DocumentStatusLog : "журнал"
    Document ||--o{ StockMovement : "источник"
    Inventory ||--o{ InventoryLine : "позиции"
    Inventory }o--o{ WarehouseCell : "охватывает"
    Inventory ||--o| Document : "документ расхождений"
    Inventory ||--o{ StockMovement : "корректировка"
    Product ||--o{ StockMovement : "движение"
    WarehouseCell ||--o{ StockMovement : "откуда/куда"
```

Девять собственных моделей:

| Модель | Что описывает |
|---|---|
| `Product` | товар: артикул, название, единица измерения |
| `WarehouseCell` | ячейка хранения: код, зона, вместимость |
| `StockItem` | остаток товара в ячейке (уникальная пара «товар + ячейка») |
| `Document` | приход/расход: тип, статус, номер, дата, автор, вложение |
| `DocumentLine` | строка документа: товар, количество, ячейка, направление |
| `DocumentStatusLog` | журнал переходов автомата |
| `Inventory` | инвентаризация: номер, статус, охваченные ячейки (M2M) |
| `InventoryLine` | фактическое количество и расхождение по позиции |
| `StockMovement` | история движения товара: кто, когда, что, откуда, куда |

Связи: `ForeignKey` — везде, где «одна сторона — много другой»;
`ManyToManyField` — `Inventory.cells` (инвентаризация охватывает несколько
ячеек, ячейка попадает в разные инвентаризации). `choices` объявлены для
статусов документа, типа документа, статуса инвентаризации, единицы измерения,
направления строки и причины движения.

### Ограничения уровня базы

Правила держит база, а не только форма: попытка нарушить возвращает
`IntegrityError`, а не тихо сохраняет неверные данные.

| Ограничение | Модель | Смысл |
|---|---|---|
| `stock_item_unique_product_cell` | `StockItem` | в ячейке одна строка остатка на товар |
| `stock_item_quantity_non_negative` | `StockItem` | остаток не бывает отрицательным |
| `document_line_quantity_positive` | `DocumentLine` | строка документа не бывает нулевой |
| `warehouse_cell_capacity_positive` | `WarehouseCell` | вместимость ячейки положительна |
| `product_sku_not_blank` | `Product` | артикул не пустой |
| `stock_movement_quantity_positive` | `StockMovement` | движение нулевой величины бессмысленно |
| `stock_movement_has_side` | `StockMovement` | у движения есть хотя бы одна сторона |
| `inventory_line_unique_position` | `InventoryLine` | позиция «товар + ячейка» в инвентаризации одна |
| `inventory_line_actual_non_negative` | `InventoryLine` | фактическое количество не отрицательно |

## Сложная часть варианта

### Подбор ячеек при расходе

Товар уходит **сначала из ячеек с меньшим остатком** — так «хвосты» по 1–2
единицы не расползаются по всему складу. Реализация: `warehouse/services.py`,
функции `pick_cells` (план без изменений) и `_post_outcome` (само списание).

Если кладовщик указал ячейку в строке, она идёт первой, но не единственной:
остаток добирается из следующих по возрастанию. Порядок строк остатка задаётся
`ORDER BY quantity, cell.code` под `select_for_update`.

Пример: в ячейках лежит 3, 7 и 10 единиц, нужен расход на 8 — спишется 3 из
первой ячейки и 5 из второй, третья не тронута.

Проверить заранее, ничего не меняя: `POST /api/documents/pick-cells/`.

### Инвентаризация с документом расхождений

1. `POST /api/inventories/` — создать (можно ограничить список ячеек).
2. `POST /api/inventories/{id}/start/` — зафиксировать учётные количества.
3. `POST /api/inventories/{id}/complete/` — передать фактические количества:
   остатки корректируются, а по расхождениям создаётся **проведённый** документ
   `adjustment` со строками обоих направлений (оприходование и списание).
4. Позицию для товара, найденного не там, где он учтён, добавляют вручную:
   `POST /api/inventories/{id}/lines/`.

Учётное количество перечитывается на момент завершения: между стартом и
завершением по ячейке могли пройти другие документы, и расхождение считается
от того, что лежит сейчас.

### История движения товара

Каждое изменение остатка оставляет запись `StockMovement` с причиной
(`income`, `outcome`, `inventory`, `cancel_income`, `cancel_outcome`), товаром,
ячейками «откуда» и «куда», количеством, документом, инвентаризацией и
пользователем. История неизменяема: в admin-панели она доступна только для
чтения, через API — только `GET`.

## Транзакции и блокировки

Все операции, меняющие несколько объектов, живут в сервисном слое
(`warehouse/services.py`) внутри `transaction.atomic`:

| Операция | Что делает | Блокировки |
|---|---|---|
| `post_document` | приход увеличивает остатки, расход списывает с подбором ячеек | `select_for_update` на документе, ячейках и строках остатков |
| `cancel_document` | отмена проведённого возвращает остатки | то же + чтение истории движений |
| `start_inventory` | фиксирует учётные количества | `select_for_update` на инвентаризации |
| `complete_inventory` | корректирует остатки и создаёт документ расхождений | `select_for_update` на инвентаризации и остатках |

Если хотя бы по одной строке не хватает товара, `WarehouseError` откатывает
транзакцию целиком: ни остатки, ни движения, ни статус документа не меняются.
Это проверяется тестами `test_outcome_insufficient_stock_rolls_back_everything`
и `test_outcome_rollback_keeps_earlier_lines_when_later_line_fails`.

Порядок блокировок фиксирован (`order_by("pk")`), поэтому две одновременные
отгрузки одного товара не устраивают взаимоблокировку.

## API

Базовый адрес — `/api/`. Авторизация — JWT: `POST /api/auth/token/` с логином и
паролем отдаёт пару токенов, access передаётся заголовком
`Authorization: Bearer <access>` и обновляется через `POST /api/auth/token/refresh/`.

Схема OpenAPI — `/api/schema/`, Swagger UI — **`/api/docs/`**.

| Метод и адрес | Кто | Что делает |
|---|---|---|
| `POST /api/auth/token/`, `POST /api/auth/token/refresh/` | аноним | получить и обновить пару JWT |
| `GET /api/auth/me/` | любой вошедший | логин и роли текущего пользователя |
| `GET /api/warehouse/stats/` | все роли склада | сводка для главного экрана |
| `GET /api/products/` | все роли склада | список товаров: `search`, `unit`, `is_active`, `ordering` |
| `POST/PUT/PATCH/DELETE /api/products/{id}/` | кладовщик, администратор | ведение справочника товаров |
| `GET /api/cells/` | все роли склада | ячейки: `search`, `zone`, `is_active`, `has_capacity` |
| `POST/PUT/PATCH/DELETE /api/cells/{id}/` | кладовщик, администратор | ведение справочника ячеек |
| `GET /api/stock/` | все роли склада | остатки: `product`, `cell`, `zone`, `in_stock`, `quantity_min/max` |
| `GET /api/documents/` | кладовщик — только свои, логист и администратор — все | `doc_type`, `status`, `author`, `created_at_after/before`, `has_attachment`, `search`, `ordering` |
| `POST /api/documents/` | кладовщик, администратор | создать черновик прихода или расхода |
| `GET /api/documents/{id}/` | по объектному правилу | карточка: строки, журнал, `allowed_transitions` |
| `PUT/PATCH /api/documents/{id}/` | кладовщик, администратор | править черновик (проведённый — 400) |
| `POST /api/documents/{id}/post/` | кладовщик, администратор | провести |
| `POST /api/documents/{id}/cancel/` | логист, администратор | отменить (проведённый — с возвратом остатков) |
| `POST /api/documents/pick-cells/` | все роли склада | план подбора ячеек под расход |
| `GET /api/inventories/` | по объектному правилу | `status`, `author`, `cell`, `created_at_after/before` |
| `POST /api/inventories/` | кладовщик, администратор | создать инвентаризацию |
| `POST /api/inventories/{id}/start/` | кладовщик, администратор | начать подсчёт |
| `POST /api/inventories/{id}/complete/` | кладовщик, администратор | ввести факт, скорректировать остатки, получить документ расхождений |
| `POST /api/inventories/{id}/lines/` | кладовщик, администратор | добавить позицию вручную |
| `POST /api/inventories/{id}/cancel/` | логист, администратор | отменить инвентаризацию |
| `GET /api/movements/` | все роли склада | история движения: `kind`, `product`, `cell`, `document`, `created_at_after/before` |
| `GET /api/employees/`, `/api/departments/` | администратор | справочник сотрудников (остался от каркаса) |
| `GET /healthz/` | аноним | живость и версия приложения |

Списки постраничные (`page`, `page_size` до 100), с фильтрами django-filter,
поиском и сортировкой. Метода `DELETE` у документов нет: документ не удаляют,
а отменяют.

## Демонстрационные данные

```bash
python manage.py seed_demo
```

Команда создаёт 8 товаров, 10 ячеек в трёх зонах, проведённый и черновой приход,
проведённый, черновой и отменённый расход, завершённую инвентаризацию с
документом расхождений, инвентаризацию в работе и черновик по всему складу.
Повторный запуск не создаёт дублей.

Два товара приходят сразу в две ячейки, поэтому подбор ячеек видно на демо-данных
без ручной подготовки: расход `OUT-DEMO-0001` списывает 15 единиц `SKU-1001`
как 10 из `B-02-02` и 5 из `A-01-01`, а 7 единиц `SKU-1003` — как 5 из `A-01-02`
и 2 из `B-02-01`. В `GET /api/movements/?document=<id>` это четыре отдельные
записи по двум строкам документа.

### Пользователи (логин / пароль / роль)

| Логин | Пароль | Роль |
|---|---|---|
| `storekeeper` | `Sklad-2026!` | Кладовщик |
| `logist` | `Logist-2026!` | Логист |
| `admin` | `Admin-2026!` | Администратор (суперпользователь, входит и в admin-панель) |

> Это **учебные демонстрационные данные** локального стенда. На реальном
> сервере такие пароли недопустимы и меняются сразу после развёртывания.

## Фронтенд (проверка 3, релиз 0.2.0)

Интерфейс платформы — SPA на React 19 и TypeScript. Django-admin остаётся только
администратору, все рабочие сценарии ролей живут в React.

- каркас: Vite 8, React 19, `react-router` 8 в режиме данных (`createBrowserRouter`),
  TanStack Query 5 для серверных данных, React Hook Form + Zod для форм, MSW и Vitest
  для тестов, Playwright для e2e;
- типы API не пишутся руками: `npm run api:types` генерирует `src/api/schema.d.ts`
  из `openapi/schema.json`, запросы идут через типизированный клиент
  (`src/api/client.ts`). Проверка `npm run api:types:check` запускается первой в
  `npm run build`, поэтому изменение API без обновления типов ломает сборку (Ф2);
- доступ: токены в `localStorage`, access обновляется до запроса, а на 401 GET
  повторяется один раз; защита маршрутов стоит в загрузчиках — аноним уходит на
  `/login?next=…`, чужая роль получает страницу «Нет доступа» (Ф3);
- состояние списков (фильтры, поиск, сортировка, страница) хранится в адресе,
  поиск идёт с задержкой, есть состояния «загрузка», «пусто», «ошибка с повтором» (Ф6);
- кнопки переходов документа строятся по `allowed_transitions` из API, а не по
  списку ролей в коде: сервер остаётся единственным источником правды (Ф7).

### Как запустить

```bash
cd platform
docker compose up -d                       # база, Django (8001), Mailpit (8027)
docker compose --profile frontend up -d    # Vite с горячей перезагрузкой (5174)
```

Открыть <http://localhost:5174>: Vite проксирует `/api`, `/media` и `/healthz`
в Django. Прокси идёт с `changeOrigin: false` — Django проверяет `Host` по
`ALLOWED_HOSTS`, и с подменой хоста он отвечал 400.

Разделы ролей: `/storekeeper`, `/logist`, `/administrator`. Адрес
`/administrator` выбран не случайно: `/admin/` занят Django-admin (его проксирует
nginx на стенде), поэтому раздел администратора платформы живёт отдельно.

### Три роли в интерфейсе

| Роль | Что делает в SPA |
|---|---|
| Кладовщик | документы (список, создание черновика, проведение), остатки, инвентаризация с вводом факта |
| Логист | все документы кладовщиков, отмена документов, подбор ячеек под расход, история движения |
| Администратор | всё перечисленное плюс справочники товаров, ячеек и сотрудников |

### Тесты фронтенда

```bash
cd platform/frontend
npm run typecheck   # tsc -b
npm run lint        # oxlint --deny-warnings
npm test            # Vitest + Testing Library + MSW: 93 теста
npm run e2e         # Playwright: 7 сценариев на запущенном приложении (E2E_BASE_URL)
```

Сценарии e2e: вход и список документов кладовщика, карточка черновика с кнопкой
проведения, документы логиста с отменой, подбор ячеек по возрастанию остатка,
переход анонима на форму входа, «Нет доступа» для чужой роли, страница «не найдено».

## Окружение разработки

Порты выбраны так, чтобы не конфликтовать с проектом `lb8`, который работает
параллельно: Django — **8001**, Postgres — **5433**, Mailpit — **8027**,
Vite — **5174** (5173 занят Vite проекта `lb9`).

```bash
cd platform
cp .env.example .env          # заполнить SECRET_KEY и POSTGRES_PASSWORD
docker compose up -d --build  # db (5433) + web (8001) + mailpit (8027)

docker compose exec web python manage.py migrate
docker compose exec web python manage.py setup_groups
docker compose exec web python manage.py seed_demo
```

Проверка: <http://localhost:8001/healthz/> → `{"status": "ok", "version": "0.2.0"}`
(версия берётся из `platform/backend/config/__init__.py` и совпадает с последним
тегом), Swagger UI — <http://localhost:8001/api/docs/>, почтовая ловушка —
<http://localhost:8027>.

Фронтенд подключается профилем (когда каталог `frontend/` уже есть):

```bash
docker compose --profile frontend up -d
```

Vite слушает 5174 (внутри контейнера — 5173) и проксирует `/api` в Django
по имени сервиса docker-сети.

### Запуск без контейнеров

```bash
cd platform/backend
python -m venv venv && venv/Scripts/pip install -r requirements/dev.txt
python manage.py migrate --settings=config.settings.dev
python manage.py runserver 8001 --settings=config.settings.dev
```

Django читает `platform/.env` — тот же файл, что и docker compose. Если база
опубликована на 5433, `DATABASE_URL` в нём уже верный.

## Тесты и покрытие

```bash
cd platform/backend
python manage.py test --settings=config.settings.test
python -m coverage run --source=. manage.py test --settings=config.settings.test
python -m coverage report
```

Текущий результат: **171 тест**, покрытие **97 %** (миграции, тесты и настройки
в процент не входят). Фронтенд проверяется отдельно: 93 теста Vitest и 7 сценариев
Playwright (см. раздел «Фронтенд»).

Обязательные по методичке проверки покрыты:

* права каждой роли — `warehouse/tests/test_api_permissions.py`;
* все переходы автомата, допустимые и недопустимые —
  `warehouse/tests/test_workflow.py`;
* транзакционная операция с откатом —
  `warehouse/tests/test_services_documents.py`;
* сложная часть варианта (подбор ячеек, инвентаризация) —
  `test_services_documents.py`, `test_services_inventory.py`;
* отсутствие N+1 — `test_api_lists.py` (`assertNumQueries` для трёх списков).

Проверка схемы:

```bash
python manage.py spectacular --validate --settings=config.settings.test
```

Команда завершается без предупреждений и ошибок.

## Прод-подобный стенд

```bash
cd platform
cp .env.prod.example .env.prod    # заполнить SECRET_KEY и POSTGRES_PASSWORD

# Самоподписанный сертификат: ключи в репозиторий не коммитим
"/c/Program Files/Git/usr/bin/openssl.exe" req -x509 -nodes -newkey rsa:2048 -days 365 \
  -keyout nginx/certs/localhost.key -out nginx/certs/localhost.crt \
  -subj "//CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"

docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
curl -k https://localhost:8443/healthz/
```

Цепочка запуска: `db` (healthy) → `migrate` (одноразовый контейнер) → `web`
(gunicorn, healthcheck по `/healthz/`) → `nginx` (8080/8443, редирект HTTP →
HTTPS, раздача SPA и проксирование `/api`, `/admin`, `/media`). Порт 80 и 443
заняты проектом магазина, поэтому стенд слушает 8080 и 8443.

Образ тегируется `wms-web:${APP_VERSION}`, поэтому откат на предыдущую версию —
это `APP_VERSION=0.1.0 … up -d --no-build`.

## Git-flow

* разработка идёт в `develop`; `main` и `develop` защищены — только через Pull Request;
* релиз — ветка `release/x.y.z` → PR в `main` **merge-коммитом** (не squash,
  чтобы коммиты релиза остались в истории) → тег `vX.Y.Z` → слияние обратно
  в `develop`;
* версия приложения живёт в `platform/backend/config/__init__.py` и обязана
  совпадать с тегом: её отдаёт `/healthz/`;
* `CHANGELOG.md` ведётся по [Keep a Changelog](https://keepachangelog.com/ru/1.1.0/).

## pre-commit

Конфигурация одна на весь репозиторий — `.pre-commit-config.yaml` в корне
(pre-commit ищет её именно там). Python-хуки ограничены `platform/backend/`:

```bash
pre-commit run --all-files
```

* `ruff check --fix` и `ruff format` — линт и формат Python;
* `trailing-whitespace`, `end-of-file-fixer`, `check-yaml`,
  `check-added-large-files`, `check-merge-conflict`, `detect-private-key`.

## Расширения (п. 4 методички)

К проверке 2 заявлены два расширения:

* **Р9 «Аудит действий»** — журнал «кто, что, когда изменил». В бэкенде уже
  есть обе его основы: `DocumentStatusLog` (переходы автомата) и
  `StockMovement` (движения товара). Экрана аудита для администратора пока нет.
* **Р4 «Экспорт»** — выгрузка отчётов в CSV/XLSX. В бэкенде не реализовано;
  данные для выгрузки (остатки, движения, документы) API уже отдаёт.

## Сборка SPA на стенде (И2)

Фронтенд собирается в образе `wms-frontend` (многоэтапный
`platform/frontend/Dockerfile`) и складывается в общий том `frontend_data`,
откуда его как статику отдаёт nginx:

```bash
cd platform
docker compose -f docker-compose.prod.yml --env-file .env.prod --profile frontend up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.prod ps -a

curl -k https://localhost:8443/healthz/                    # {"status": "ok", "version": "0.3.0"}
curl -k -o /dev/null -w "%{http_code}\n" https://localhost:8443/storekeeper/documents
```

Сборка лежит в образе в `/opt/dist`: точка монтирования тома перекрыла бы
`/app/dist`, поэтому сервис `frontend` копирует файлы в том при запуске.
Файлы сборки носят хеш в имени и кэшируются на год, а `index.html` — нет,
поэтому после обновления версии браузер не показывает старую сборку.

На этом компьютере стенд слушает **8080/8443** (80 и 443 заняты стендом проекта
магазина). Из-за нестандартного порта перенаправление с HTTP теряет порт
(`http://localhost:8080/...` → `https://localhost/...`); на настоящих 80/443 это
верно, а для локальной проверки открывайте сразу `https://localhost:8443`.

## Структура бэкенда

```
config/       настройки (base/dev/prod/test), urls, healthz
accounts/     своя модель пользователя (AUTH_USER_MODEL)
employees/    справочник сотрудников и отделов (остался от каркаса)
warehouse/    домен склада:
  enums.py      перечисления (статусы, типы, единицы измерения)
  workflow.py   автомат статусов и роли — единственное место с правилами переходов
  models.py     девять моделей и ограничения базы
  services.py   транзакционные операции: проведение, отмена, инвентаризация
  permissions.py классы прав по ролям
  serializers.py, filters.py, views.py, urls.py
  validators.py проверка типа и размера вложений
  management/commands/  setup_groups, seed_demo
  tests/        тесты (171 в проекте)
```
