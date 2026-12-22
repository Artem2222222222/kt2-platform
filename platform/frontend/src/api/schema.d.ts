export interface paths {
    "/api/auth/token/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * @description Takes a set of user credentials and returns an access and refresh JSON web
         *     token pair to prove the authentication of those credentials.
         */
        post: operations["auth_token_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/token/refresh/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * @description Takes a refresh type JSON web token and returns an access type JSON web
         *     token if the refresh token is valid.
         */
        post: operations["auth_token_refresh_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/me/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Текущий пользователь и его роли
         * @description Кто я и какие у меня роли — фронтенд строит меню по этому ответу.
         */
        get: operations["auth_me_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/warehouse/stats/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Сводка по складу
         * @description Сводка для главного экрана: сколько товаров, ячеек, документов и движений.
         */
        get: operations["warehouse_stats_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/products/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Список товаров
         * @description Товары: читают все роли склада, меняют кладовщик и администратор.
         */
        get: operations["products_list"];
        put?: never;
        /**
         * Создать товар (кладовщик, администратор)
         * @description Товары: читают все роли склада, меняют кладовщик и администратор.
         */
        post: operations["products_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/products/{id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Карточка товара
         * @description Товары: читают все роли склада, меняют кладовщик и администратор.
         */
        get: operations["products_retrieve"];
        /**
         * Изменить товар (кладовщик, администратор)
         * @description Товары: читают все роли склада, меняют кладовщик и администратор.
         */
        put: operations["products_update"];
        post?: never;
        /**
         * Удалить товар (кладовщик, администратор)
         * @description Товары: читают все роли склада, меняют кладовщик и администратор.
         */
        delete: operations["products_destroy"];
        options?: never;
        head?: never;
        /**
         * Частично изменить товар
         * @description Товары: читают все роли склада, меняют кладовщик и администратор.
         */
        patch: operations["products_partial_update"];
        trace?: never;
    };
    "/api/cells/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Список ячеек хранения
         * @description Ячейки хранения: читают все роли, меняют кладовщик и администратор.
         */
        get: operations["cells_list"];
        put?: never;
        /**
         * Создать ячейку (кладовщик, администратор)
         * @description Ячейки хранения: читают все роли, меняют кладовщик и администратор.
         */
        post: operations["cells_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/cells/{id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Карточка ячейки
         * @description Ячейки хранения: читают все роли, меняют кладовщик и администратор.
         */
        get: operations["cells_retrieve"];
        /**
         * Изменить ячейку (кладовщик, администратор)
         * @description Ячейки хранения: читают все роли, меняют кладовщик и администратор.
         */
        put: operations["cells_update"];
        post?: never;
        /**
         * Удалить ячейку (кладовщик, администратор)
         * @description Ячейки хранения: читают все роли, меняют кладовщик и администратор.
         */
        delete: operations["cells_destroy"];
        options?: never;
        head?: never;
        /**
         * Частично изменить ячейку
         * @description Ячейки хранения: читают все роли, меняют кладовщик и администратор.
         */
        patch: operations["cells_partial_update"];
        trace?: never;
    };
    "/api/stock/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Остатки по ячейкам
         * @description Остатки: только чтение. Меняются исключительно проведением документов.
         */
        get: operations["stock_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/stock/export/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Выгрузить список в файл
         * @description Отдаёт файл с текущим отбором: CSV или XLSX.
         */
        get: operations["stock_export_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/stock/{id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Остаток товара в ячейке
         * @description Остатки: только чтение. Меняются исключительно проведением документов.
         */
        get: operations["stock_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/documents/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Список документов
         * @description Документы прихода и расхода.
         *
         *     Кладовщик видит только свои документы — чужой отдаёт 404. Логист и
         *     администратор видят все: логисту нужно отменять документы кладовщиков.
         *     Метода DELETE нет: документ не удаляют, а отменяют.
         */
        get: operations["documents_list"];
        put?: never;
        /**
         * Создать черновик документа (кладовщик, администратор)
         * @description Документы прихода и расхода.
         *
         *     Кладовщик видит только свои документы — чужой отдаёт 404. Логист и
         *     администратор видят все: логисту нужно отменять документы кладовщиков.
         *     Метода DELETE нет: документ не удаляют, а отменяют.
         */
        post: operations["documents_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/documents/export/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Выгрузить список в файл
         * @description Отдаёт файл с текущим отбором: CSV или XLSX.
         */
        get: operations["documents_export_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/documents/pick-cells/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Предварительный подбор ячеек под расход
         * @description Показать, из каких ячеек уйдёт товар, ничего не меняя.
         *
         *     Порядок — по возрастанию остатка: сначала освобождаются ячейки,
         *     где товара меньше всего.
         */
        post: operations["documents_pick_cells_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/documents/{id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Карточка документа
         * @description Документы прихода и расхода.
         *
         *     Кладовщик видит только свои документы — чужой отдаёт 404. Логист и
         *     администратор видят все: логисту нужно отменять документы кладовщиков.
         *     Метода DELETE нет: документ не удаляют, а отменяют.
         */
        get: operations["documents_retrieve"];
        /**
         * Изменить черновик документа
         * @description Документы прихода и расхода.
         *
         *     Кладовщик видит только свои документы — чужой отдаёт 404. Логист и
         *     администратор видят все: логисту нужно отменять документы кладовщиков.
         *     Метода DELETE нет: документ не удаляют, а отменяют.
         */
        put: operations["documents_update"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Частично изменить черновик документа
         * @description Документы прихода и расхода.
         *
         *     Кладовщик видит только свои документы — чужой отдаёт 404. Логист и
         *     администратор видят все: логисту нужно отменять документы кладовщиков.
         *     Метода DELETE нет: документ не удаляют, а отменяют.
         */
        patch: operations["documents_partial_update"];
        trace?: never;
    };
    "/api/documents/{id}/cancel/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Отменить документ (логист, администратор)
         * @description Отменить. Отмена проведённого документа возвращает остатки.
         */
        post: operations["documents_cancel_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/documents/{id}/post/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Провести документ (кладовщик, администратор)
         * @description Провести: приход увеличивает остатки, расход списывает с подбором ячеек.
         */
        post: operations["documents_post_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/documents/{id}/print/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Печатная форма документа
         * @description Сервер отдаёт готовую HTML-страницу с позициями, историей статусов и местом для подписей; браузер печатает её в PDF.
         */
        get: operations["documents_print_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/inventories/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Список инвентаризаций
         * @description Инвентаризация: подсчёт факта, документ расхождений и корректировка остатков.
         */
        get: operations["inventories_list"];
        put?: never;
        /**
         * Создать инвентаризацию (кладовщик, администратор)
         * @description Инвентаризация: подсчёт факта, документ расхождений и корректировка остатков.
         */
        post: operations["inventories_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/inventories/{id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Карточка инвентаризации
         * @description Инвентаризация: подсчёт факта, документ расхождений и корректировка остатков.
         */
        get: operations["inventories_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/inventories/{id}/lines/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Добавить позицию в инвентаризацию
         * @description Добавить позицию вручную — для товара, найденного не там, где он учтён.
         */
        post: operations["inventories_lines_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/inventories/{id}/cancel/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Отменить инвентаризацию (логист, администратор)
         * @description Инвентаризация: подсчёт факта, документ расхождений и корректировка остатков.
         */
        post: operations["inventories_cancel_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/inventories/{id}/complete/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Завершить инвентаризацию
         * @description Ввести фактические количества: остатки корректируются, создаётся документ расхождений.
         */
        post: operations["inventories_complete_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/inventories/{id}/start/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Начать инвентаризацию
         * @description Зафиксировать учётные количества по позициям и перейти в статус «идёт подсчёт».
         */
        post: operations["inventories_start_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/movements/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * История движения товара
         * @description История движения: кто, когда, что, откуда, куда и сколько.
         *
         *     Только чтение и без объектного ограничения: история склада общая, её
         *     смотрят все роли — иначе кладовщик не увидит, кто израсходовал его товар.
         */
        get: operations["movements_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/movements/export/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Выгрузить список в файл
         * @description Отдаёт файл с текущим отбором: CSV или XLSX.
         */
        get: operations["movements_export_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/movements/{id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Одно движение товара
         * @description История движения: кто, когда, что, откуда, куда и сколько.
         *
         *     Только чтение и без объектного ограничения: история склада общая, её
         *     смотрят все роли — иначе кладовщик не увидит, кто израсходовал его товар.
         */
        get: operations["movements_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/audit/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * @description Журнал действий: администратор видит, кто и что менял.
         *
         *     Права — `IsAdminUser`: журнал содержит действия всех ролей, поэтому
         *     кладовщику и логисту он не показывается (403), а анониму — 401.
         */
        get: operations["audit_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/audit/{id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * @description Журнал действий: администратор видит, кто и что менял.
         *
         *     Права — `IsAdminUser`: журнал содержит действия всех ролей, поэтому
         *     кладовщику и логисту он не показывается (403), а анониму — 401.
         */
        get: operations["audit_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/employees/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description CRUD для сотрудников: list, retrieve, create, update, destroy. */
        get: operations["employees_list"];
        put?: never;
        /** @description CRUD для сотрудников: list, retrieve, create, update, destroy. */
        post: operations["employees_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/employees/{id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description CRUD для сотрудников: list, retrieve, create, update, destroy. */
        get: operations["employees_retrieve"];
        /** @description CRUD для сотрудников: list, retrieve, create, update, destroy. */
        put: operations["employees_update"];
        post?: never;
        /** @description CRUD для сотрудников: list, retrieve, create, update, destroy. */
        delete: operations["employees_destroy"];
        options?: never;
        head?: never;
        /** @description CRUD для сотрудников: list, retrieve, create, update, destroy. */
        patch: operations["employees_partial_update"];
        trace?: never;
    };
    "/api/departments/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description CRUD для отделов. */
        get: operations["departments_list"];
        put?: never;
        /** @description CRUD для отделов. */
        post: operations["departments_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/departments/{id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description CRUD для отделов. */
        get: operations["departments_retrieve"];
        /** @description CRUD для отделов. */
        put: operations["departments_update"];
        post?: never;
        /** @description CRUD для отделов. */
        delete: operations["departments_destroy"];
        options?: never;
        head?: never;
        /** @description CRUD для отделов. */
        patch: operations["departments_partial_update"];
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /**
         * @description * `created` - Создание
         *     * `updated` - Изменение
         *     * `deleted` - Удаление
         *     * `posted` - Проведение
         *     * `cancelled` - Отмена
         *     * `started` - Начало подсчёта
         *     * `completed` - Завершение подсчёта
         * @enum {string}
         */
        ActionEnum: "created" | "updated" | "deleted" | "posted" | "cancelled" | "started" | "completed";
        /** @description Запись журнала для экрана аудита. */
        AuditRecord: {
            readonly id: number;
            /**
             * Когда
             * Format: date-time
             */
            readonly created_at: string;
            /** Кто */
            readonly actor: number | null;
            readonly actor_name: string;
            /** Действие */
            readonly action: components["schemas"]["ActionEnum"];
            readonly action_display: string;
            /** Объект */
            readonly entity: string;
            /** Идентификатор */
            readonly object_id: string;
            /** Название объекта */
            readonly object_repr: string;
            /** Изменения */
            readonly changes: unknown;
            /** Комментарий */
            readonly comment: string;
        };
        /** @enum {unknown} */
        BlankEnum: "";
        Department: {
            readonly id: number;
            /** Название */
            name: string;
            /** Описание */
            description?: string;
        };
        DepartmentRequest: {
            /** Название */
            name: string;
            /** Описание */
            description?: string;
        };
        /** @description Документ на чтение: строки, журнал и доступные текущему пользователю переходы. */
        Document: {
            readonly id: number;
            /** Номер */
            number: string;
            /** Тип */
            doc_type: components["schemas"]["DocumentTypeEnum"];
            readonly doc_type_display: string;
            /** Статус */
            status?: components["schemas"]["DocumentStatusEnum"];
            readonly status_display: string;
            /** Автор */
            author: number;
            readonly author_username: string;
            /** Комментарий */
            comment?: string;
            /**
             * Вложение
             * Format: uri
             */
            attachment?: string | null;
            /**
             * Создан
             * Format: date-time
             */
            readonly created_at: string;
            /**
             * Проведён
             * Format: date-time
             */
            posted_at?: string | null;
            /**
             * Отменён
             * Format: date-time
             */
            cancelled_at?: string | null;
            /** Format: double */
            readonly total_quantity: number;
            readonly lines: components["schemas"]["DocumentLine"][];
            readonly history: components["schemas"]["DocumentStatusLog"][];
            readonly allowed_transitions: string[];
        };
        /** @description Строка документа на чтение. */
        DocumentLine: {
            readonly id: number;
            /** Товар */
            product: number;
            readonly product_sku: string;
            readonly product_name: string;
            readonly product_unit: string;
            /**
             * Ячейка
             * @description Для расхода можно не указывать: ячейки подберёт сервис
             */
            cell?: number | null;
            readonly cell_code: string;
            /**
             * Количество
             * Format: double
             */
            quantity: number;
            /**
             * Направление
             * @description У прихода всегда «оприходование», у расхода — «списание»
             *
             *     * `in` - Оприходование
             *     * `out` - Списание
             */
            direction?: components["schemas"]["LineDirectionEnum"];
            readonly direction_display: string;
        };
        /** @description Строка документа на запись. */
        DocumentLineWrite: {
            product: number;
            cell?: number | null;
            /** Format: double */
            quantity: number;
        };
        /** @description Строка документа на запись. */
        DocumentLineWriteRequest: {
            product: number;
            cell?: number | null;
            /** Format: double */
            quantity: number;
        };
        /**
         * @description * `draft` - Черновик
         *     * `posted` - Проведён
         *     * `cancelled` - Отменён
         * @enum {string}
         */
        DocumentStatusEnum: "draft" | "posted" | "cancelled";
        /** @description Запись журнала переходов. */
        DocumentStatusLog: {
            readonly id: number;
            /** Был */
            from_status?: components["schemas"]["DocumentStatusEnum"] | components["schemas"]["BlankEnum"];
            readonly from_status_display: string;
            /** Стал */
            to_status: components["schemas"]["DocumentStatusEnum"];
            readonly to_status_display: string;
            /** Кто изменил */
            changed_by?: number | null;
            readonly changed_by_username: string;
            /** Комментарий */
            comment?: string;
            /**
             * Когда
             * Format: date-time
             */
            readonly created_at: string;
        };
        /** @description Тело запроса на проведение или отмену документа. */
        DocumentTransitionRequest: {
            /** @default  */
            comment: string;
        };
        /**
         * @description * `income` - Приход
         *     * `outcome` - Расход
         *     * `adjustment` - Расхождение по инвентаризации
         * @enum {string}
         */
        DocumentTypeEnum: "income" | "outcome" | "adjustment";
        /** @description Создание и правка черновика документа. */
        DocumentWrite: {
            number?: string;
            doc_type: components["schemas"]["DocumentTypeEnum"];
            /** @default  */
            comment: string;
            /** Format: uri */
            attachment?: string | null;
            lines: components["schemas"]["DocumentLineWrite"][];
        };
        /** @description Создание и правка черновика документа. */
        DocumentWriteRequest: {
            number?: string;
            doc_type: components["schemas"]["DocumentTypeEnum"];
            /** @default  */
            comment: string;
            /** Format: binary */
            attachment?: string | null;
            lines: components["schemas"]["DocumentLineWriteRequest"][];
        };
        Employee: {
            readonly id: number;
            /** ФИО */
            full_name: string;
            /** Должность */
            position: string;
            /**
             * Дата приёма
             * Format: date
             */
            hired_at: string;
            /** Отдел */
            department?: number | null;
            readonly department_name: string;
        };
        EmployeeRequest: {
            /** ФИО */
            full_name: string;
            /** Должность */
            position: string;
            /**
             * Дата приёма
             * Format: date
             */
            hired_at: string;
            /** Отдел */
            department?: number | null;
        };
        /** @description Инвентаризация на чтение. */
        Inventory: {
            readonly id: number;
            /** Номер */
            number: string;
            /** Статус */
            status?: components["schemas"]["InventoryStatusEnum"];
            readonly status_display: string;
            /** Автор */
            author: number;
            readonly author_username: string;
            /**
             * Проверяемые ячейки
             * @description Пусто — инвентаризация по всему складу
             */
            cells?: number[];
            readonly cells_count: number;
            /** Комментарий */
            comment?: string;
            /**
             * Создана
             * Format: date-time
             */
            readonly created_at: string;
            /**
             * Начата
             * Format: date-time
             */
            started_at?: string | null;
            /**
             * Завершена
             * Format: date-time
             */
            completed_at?: string | null;
            /** Документ расхождений */
            discrepancy_document?: number | null;
            readonly discrepancy_document_number: string;
            readonly lines: components["schemas"]["InventoryLine"][];
        };
        /** @description Завершение инвентаризации: фактические количества по позициям. */
        InventoryCompleteRequest: {
            lines?: components["schemas"]["InventoryLineActualRequest"][];
            /** @default  */
            comment: string;
        };
        /** @description Позиция инвентаризации с расхождением. */
        InventoryLine: {
            readonly id: number;
            /** Товар */
            product: number;
            readonly product_sku: string;
            readonly product_name: string;
            /** Ячейка */
            cell: number;
            readonly cell_code: string;
            /**
             * По учёту
             * Format: double
             */
            expected_quantity?: number;
            /**
             * Фактически
             * Format: double
             * @description Пусто — ещё не пересчитано
             */
            actual_quantity?: number | null;
            /**
             * Format: double
             * @default 0
             */
            readonly difference: number;
        };
        /** @description Фактическое количество по одной позиции инвентаризации. */
        InventoryLineActualRequest: {
            id: number;
            /** Format: double */
            actual_quantity: number;
        };
        /** @description Ручное добавление позиции: товар найден не там, где учтён. */
        InventoryLineCreateRequest: {
            product: number;
            cell: number;
            /** Format: double */
            actual_quantity?: number | null;
        };
        /**
         * @description * `draft` - Черновик
         *     * `in_progress` - Идёт подсчёт
         *     * `completed` - Завершена
         *     * `cancelled` - Отменена
         * @enum {string}
         */
        InventoryStatusEnum: "draft" | "in_progress" | "completed" | "cancelled";
        /** @description Создание инвентаризации. */
        InventoryWrite: {
            number?: string;
            cells?: number[];
            /** @default  */
            comment: string;
        };
        /** @description Создание инвентаризации. */
        InventoryWriteRequest: {
            number?: string;
            cells?: number[];
            /** @default  */
            comment: string;
        };
        /**
         * @description * `in` - Оприходование
         *     * `out` - Списание
         * @enum {string}
         */
        LineDirectionEnum: "in" | "out";
        /**
         * @description * `income` - Приход по документу
         *     * `outcome` - Расход по документу
         *     * `inventory` - Корректировка по инвентаризации
         *     * `cancel_income` - Отмена прихода
         *     * `cancel_outcome` - Отмена расхода
         * @enum {string}
         */
        MovementKindEnum: "income" | "outcome" | "inventory" | "cancel_income" | "cancel_outcome";
        PaginatedAuditRecordList: {
            /** @example 123 */
            count: number;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=4
             */
            next?: string | null;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=2
             */
            previous?: string | null;
            results: components["schemas"]["AuditRecord"][];
        };
        PaginatedDepartmentList: {
            /** @example 123 */
            count: number;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=4
             */
            next?: string | null;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=2
             */
            previous?: string | null;
            results: components["schemas"]["Department"][];
        };
        PaginatedDocumentList: {
            /** @example 123 */
            count: number;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=4
             */
            next?: string | null;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=2
             */
            previous?: string | null;
            results: components["schemas"]["Document"][];
        };
        PaginatedEmployeeList: {
            /** @example 123 */
            count: number;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=4
             */
            next?: string | null;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=2
             */
            previous?: string | null;
            results: components["schemas"]["Employee"][];
        };
        PaginatedInventoryList: {
            /** @example 123 */
            count: number;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=4
             */
            next?: string | null;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=2
             */
            previous?: string | null;
            results: components["schemas"]["Inventory"][];
        };
        PaginatedPickCellsResultList: {
            /** @example 123 */
            count: number;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=4
             */
            next?: string | null;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=2
             */
            previous?: string | null;
            results: components["schemas"]["PickCellsResult"][];
        };
        PaginatedProductList: {
            /** @example 123 */
            count: number;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=4
             */
            next?: string | null;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=2
             */
            previous?: string | null;
            results: components["schemas"]["Product"][];
        };
        PaginatedStockItemList: {
            /** @example 123 */
            count: number;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=4
             */
            next?: string | null;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=2
             */
            previous?: string | null;
            results: components["schemas"]["StockItem"][];
        };
        PaginatedStockMovementList: {
            /** @example 123 */
            count: number;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=4
             */
            next?: string | null;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=2
             */
            previous?: string | null;
            results: components["schemas"]["StockMovement"][];
        };
        PaginatedWarehouseCellList: {
            /** @example 123 */
            count: number;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=4
             */
            next?: string | null;
            /**
             * Format: uri
             * @example http://api.example.org/accounts/?page=2
             */
            previous?: string | null;
            results: components["schemas"]["WarehouseCell"][];
        };
        PatchedDepartmentRequest: {
            /** Название */
            name?: string;
            /** Описание */
            description?: string;
        };
        /** @description Создание и правка черновика документа. */
        PatchedDocumentWriteRequest: {
            number?: string;
            doc_type?: components["schemas"]["DocumentTypeEnum"];
            /** @default  */
            comment: string;
            /** Format: binary */
            attachment?: string | null;
            lines?: components["schemas"]["DocumentLineWriteRequest"][];
        };
        PatchedEmployeeRequest: {
            /** ФИО */
            full_name?: string;
            /** Должность */
            position?: string;
            /**
             * Дата приёма
             * Format: date
             */
            hired_at?: string;
            /** Отдел */
            department?: number | null;
        };
        /** @description Товар. `total_quantity` считается по остаткам, а не хранится в товаре. */
        PatchedProductRequest: {
            /** Артикул */
            sku?: string;
            /** Название */
            name?: string;
            /** Единица измерения */
            unit?: components["schemas"]["ProductUnitEnum"];
            /** Описание */
            description?: string;
            /** Активен */
            is_active?: boolean;
        };
        /** @description Ячейка хранения. `used_quantity` — сколько в ней лежит сейчас. */
        PatchedWarehouseCellRequest: {
            /** Код ячейки */
            code?: string;
            /** Зона */
            zone?: string;
            /**
             * Вместимость
             * Format: double
             * @description Пусто — без ограничения
             */
            capacity?: number | null;
            /** Активна */
            is_active?: boolean;
        };
        /** @description Запрос на предварительный подбор ячеек под расход. */
        PickCellsRequest: {
            product: number;
            /** Format: double */
            quantity: number;
            cell?: number | null;
        };
        /** @description План подбора: из какой ячейки сколько уйдёт. */
        PickCellsResult: {
            cell: number;
            cell_code: string;
            /** Format: double */
            quantity: number;
        };
        /** @description Товар. `total_quantity` считается по остаткам, а не хранится в товаре. */
        Product: {
            readonly id: number;
            /** Артикул */
            sku: string;
            /** Название */
            name: string;
            /** Единица измерения */
            unit?: components["schemas"]["ProductUnitEnum"];
            readonly unit_display: string;
            /** Описание */
            description?: string;
            /** Активен */
            is_active?: boolean;
            /**
             * Создан
             * Format: date-time
             */
            readonly created_at: string;
            /** Format: double */
            readonly total_quantity: number;
        };
        /** @description Товар. `total_quantity` считается по остаткам, а не хранится в товаре. */
        ProductRequest: {
            /** Артикул */
            sku: string;
            /** Название */
            name: string;
            /** Единица измерения */
            unit?: components["schemas"]["ProductUnitEnum"];
            /** Описание */
            description?: string;
            /** Активен */
            is_active?: boolean;
        };
        /**
         * @description * `piece` - шт
         *     * `kg` - кг
         *     * `liter` - л
         *     * `pack` - упак
         * @enum {string}
         */
        ProductUnitEnum: "piece" | "kg" | "liter" | "pack";
        /** @description Остаток товара в ячейке. */
        StockItem: {
            readonly id: number;
            /** Товар */
            product: number;
            readonly product_sku: string;
            readonly product_name: string;
            readonly product_unit: string;
            /** Ячейка */
            cell: number;
            readonly cell_code: string;
            readonly cell_zone: string;
            /**
             * Количество
             * Format: double
             */
            quantity?: number;
            /**
             * Изменён
             * Format: date-time
             */
            readonly updated_at: string;
        };
        /** @description История движения товара. */
        StockMovement: {
            readonly id: number;
            /** Причина */
            kind: components["schemas"]["MovementKindEnum"];
            readonly kind_display: string;
            /** Товар */
            product: number;
            readonly product_sku: string;
            readonly product_name: string;
            /** Откуда */
            cell_from?: number | null;
            readonly cell_from_code: string;
            /** Куда */
            cell_to?: number | null;
            readonly cell_to_code: string;
            /**
             * Количество
             * Format: double
             */
            quantity: number;
            /** Документ */
            document?: number | null;
            readonly document_number: string;
            /** Инвентаризация */
            inventory?: number | null;
            readonly inventory_number: string;
            /** Кто выполнил */
            created_by?: number | null;
            readonly created_by_username: string;
            /** Комментарий */
            comment?: string;
            /**
             * Когда
             * Format: date-time
             */
            readonly created_at: string;
        };
        TokenObtainPair: {
            readonly access: string;
            readonly refresh: string;
        };
        TokenObtainPairRequest: {
            username: string;
            password: string;
        };
        TokenRefresh: {
            readonly access: string;
        };
        TokenRefreshRequest: {
            refresh: string;
        };
        /** @description Текущий пользователь: кто он и какие у него роли. */
        User: {
            readonly id: number;
            /**
             * Имя пользователя
             * @description Обязательное поле. Не более 150 символов. Только буквы, цифры и символы @/./+/-/_.
             */
            username: string;
            /** Имя */
            first_name?: string;
            /** Фамилия */
            last_name?: string;
            /** Адрес электронной почты */
            email?: string;
            readonly roles: string[];
            /**
             * Статус суперпользователя
             * @description Указывает, что пользователь имеет все права без явного их назначения.
             */
            is_superuser?: boolean;
        };
        /** @description Ячейка хранения. `used_quantity` — сколько в ней лежит сейчас. */
        WarehouseCell: {
            readonly id: number;
            /** Код ячейки */
            code: string;
            /** Зона */
            zone: string;
            /**
             * Вместимость
             * Format: double
             * @description Пусто — без ограничения
             */
            capacity?: number | null;
            /** Активна */
            is_active?: boolean;
            /**
             * Создана
             * Format: date-time
             */
            readonly created_at: string;
            /** Format: double */
            readonly used_quantity: number;
        };
        /** @description Ячейка хранения. `used_quantity` — сколько в ней лежит сейчас. */
        WarehouseCellRequest: {
            /** Код ячейки */
            code: string;
            /** Зона */
            zone: string;
            /**
             * Вместимость
             * Format: double
             * @description Пусто — без ограничения
             */
            capacity?: number | null;
            /** Активна */
            is_active?: boolean;
        };
        /** @description Сводка по складу для главного экрана. */
        WarehouseStats: {
            products: number;
            cells: number;
            stock_positions: number;
            documents_draft: number;
            documents_posted: number;
            inventories_open: number;
            movements: number;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    auth_token_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TokenObtainPairRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["TokenObtainPairRequest"];
                "multipart/form-data": components["schemas"]["TokenObtainPairRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenObtainPair"];
                };
            };
        };
    };
    auth_token_refresh_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TokenRefreshRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["TokenRefreshRequest"];
                "multipart/form-data": components["schemas"]["TokenRefreshRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenRefresh"];
                };
            };
        };
    };
    auth_me_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["User"];
                };
            };
        };
    };
    warehouse_stats_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WarehouseStats"];
                };
            };
        };
    };
    products_list: {
        parameters: {
            query?: {
                is_active?: boolean;
                /** @description Название содержит */
                name?: string;
                /** @description Which field to use when ordering the results. */
                ordering?: string;
                /** @description A page number within the paginated result set. */
                page?: number;
                /** @description Number of results to return per page. */
                page_size?: number;
                /** @description A search term. */
                search?: string;
                /** @description Артикул содержит */
                sku?: string;
                /**
                 * @description * `piece` - шт
                 *     * `kg` - кг
                 *     * `liter` - л
                 *     * `pack` - упак
                 */
                unit?: "kg" | "liter" | "pack" | "piece";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedProductList"];
                };
            };
        };
    };
    products_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProductRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["ProductRequest"];
                "multipart/form-data": components["schemas"]["ProductRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Product"];
                };
            };
        };
    };
    products_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this товар. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Product"];
                };
            };
        };
    };
    products_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this товар. */
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProductRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["ProductRequest"];
                "multipart/form-data": components["schemas"]["ProductRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Product"];
                };
            };
        };
    };
    products_destroy: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this товар. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    products_partial_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this товар. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["PatchedProductRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["PatchedProductRequest"];
                "multipart/form-data": components["schemas"]["PatchedProductRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Product"];
                };
            };
        };
    };
    cells_list: {
        parameters: {
            query?: {
                /** @description Код содержит */
                code?: string;
                /** @description Есть ограничение вместимости */
                has_capacity?: boolean;
                is_active?: boolean;
                /** @description Which field to use when ordering the results. */
                ordering?: string;
                /** @description A page number within the paginated result set. */
                page?: number;
                /** @description Number of results to return per page. */
                page_size?: number;
                /** @description A search term. */
                search?: string;
                /** @description Зона содержит */
                zone?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedWarehouseCellList"];
                };
            };
        };
    };
    cells_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["WarehouseCellRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["WarehouseCellRequest"];
                "multipart/form-data": components["schemas"]["WarehouseCellRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WarehouseCell"];
                };
            };
        };
    };
    cells_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this ячейка хранения. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WarehouseCell"];
                };
            };
        };
    };
    cells_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this ячейка хранения. */
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["WarehouseCellRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["WarehouseCellRequest"];
                "multipart/form-data": components["schemas"]["WarehouseCellRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WarehouseCell"];
                };
            };
        };
    };
    cells_destroy: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this ячейка хранения. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    cells_partial_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this ячейка хранения. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["PatchedWarehouseCellRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["PatchedWarehouseCellRequest"];
                "multipart/form-data": components["schemas"]["PatchedWarehouseCellRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WarehouseCell"];
                };
            };
        };
    };
    stock_list: {
        parameters: {
            query?: {
                cell?: number;
                /** @description Только непустые */
                in_stock?: boolean;
                /** @description Which field to use when ordering the results. */
                ordering?: string;
                /** @description A page number within the paginated result set. */
                page?: number;
                /** @description Number of results to return per page. */
                page_size?: number;
                product?: number;
                product_sku?: string;
                quantity_max?: number;
                quantity_min?: number;
                /** @description A search term. */
                search?: string;
                zone?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedStockItemList"];
                };
            };
        };
    };
    stock_export_retrieve: {
        parameters: {
            query?: {
                /** @description Формат файла: csv (по умолчанию) или xlsx */
                export?: "csv" | "xlsx";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string;
                };
            };
        };
    };
    stock_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this остаток в ячейке. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StockItem"];
                };
            };
        };
    };
    documents_list: {
        parameters: {
            query?: {
                author?: number;
                created_at_after?: string;
                created_at_before?: string;
                /**
                 * @description * `income` - Приход
                 *     * `outcome` - Расход
                 *     * `adjustment` - Расхождение по инвентаризации
                 */
                doc_type?: "adjustment" | "income" | "outcome";
                has_attachment?: boolean;
                number?: string;
                /** @description Which field to use when ordering the results. */
                ordering?: string;
                /** @description A page number within the paginated result set. */
                page?: number;
                /** @description Number of results to return per page. */
                page_size?: number;
                /** @description A search term. */
                search?: string;
                /**
                 * @description * `draft` - Черновик
                 *     * `posted` - Проведён
                 *     * `cancelled` - Отменён
                 */
                status?: "cancelled" | "draft" | "posted";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedDocumentList"];
                };
            };
        };
    };
    documents_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentWriteRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["DocumentWriteRequest"];
                "multipart/form-data": components["schemas"]["DocumentWriteRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentWrite"];
                };
            };
        };
    };
    documents_export_retrieve: {
        parameters: {
            query?: {
                /** @description Формат файла: csv (по умолчанию) или xlsx */
                export?: "csv" | "xlsx";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string;
                };
            };
        };
    };
    documents_pick_cells_create: {
        parameters: {
            query?: {
                author?: number;
                created_at_after?: string;
                created_at_before?: string;
                /**
                 * @description * `income` - Приход
                 *     * `outcome` - Расход
                 *     * `adjustment` - Расхождение по инвентаризации
                 */
                doc_type?: "adjustment" | "income" | "outcome";
                has_attachment?: boolean;
                number?: string;
                /** @description Which field to use when ordering the results. */
                ordering?: string;
                /** @description A page number within the paginated result set. */
                page?: number;
                /** @description Number of results to return per page. */
                page_size?: number;
                /** @description A search term. */
                search?: string;
                /**
                 * @description * `draft` - Черновик
                 *     * `posted` - Проведён
                 *     * `cancelled` - Отменён
                 */
                status?: "cancelled" | "draft" | "posted";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PickCellsRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["PickCellsRequest"];
                "multipart/form-data": components["schemas"]["PickCellsRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedPickCellsResultList"];
                };
            };
        };
    };
    documents_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this документ. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Document"];
                };
            };
        };
    };
    documents_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this документ. */
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentWriteRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["DocumentWriteRequest"];
                "multipart/form-data": components["schemas"]["DocumentWriteRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentWrite"];
                };
            };
        };
    };
    documents_partial_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this документ. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["PatchedDocumentWriteRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["PatchedDocumentWriteRequest"];
                "multipart/form-data": components["schemas"]["PatchedDocumentWriteRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentWrite"];
                };
            };
        };
    };
    documents_cancel_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this документ. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["DocumentTransitionRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["DocumentTransitionRequest"];
                "multipart/form-data": components["schemas"]["DocumentTransitionRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Document"];
                };
            };
        };
    };
    documents_post_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this документ. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["DocumentTransitionRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["DocumentTransitionRequest"];
                "multipart/form-data": components["schemas"]["DocumentTransitionRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Document"];
                };
            };
        };
    };
    documents_print_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this документ. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string;
                };
            };
        };
    };
    inventories_list: {
        parameters: {
            query?: {
                author?: number;
                cell?: number;
                created_at_after?: string;
                created_at_before?: string;
                number?: string;
                /** @description Which field to use when ordering the results. */
                ordering?: string;
                /** @description A page number within the paginated result set. */
                page?: number;
                /** @description Number of results to return per page. */
                page_size?: number;
                /** @description A search term. */
                search?: string;
                /**
                 * @description * `draft` - Черновик
                 *     * `in_progress` - Идёт подсчёт
                 *     * `completed` - Завершена
                 *     * `cancelled` - Отменена
                 */
                status?: "cancelled" | "completed" | "draft" | "in_progress";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedInventoryList"];
                };
            };
        };
    };
    inventories_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["InventoryWriteRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["InventoryWriteRequest"];
                "multipart/form-data": components["schemas"]["InventoryWriteRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InventoryWrite"];
                };
            };
        };
    };
    inventories_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this инвентаризация. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Inventory"];
                };
            };
        };
    };
    inventories_lines_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this инвентаризация. */
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["InventoryLineCreateRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["InventoryLineCreateRequest"];
                "multipart/form-data": components["schemas"]["InventoryLineCreateRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InventoryLine"];
                };
            };
        };
    };
    inventories_cancel_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this инвентаризация. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["DocumentTransitionRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["DocumentTransitionRequest"];
                "multipart/form-data": components["schemas"]["DocumentTransitionRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Inventory"];
                };
            };
        };
    };
    inventories_complete_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this инвентаризация. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["InventoryCompleteRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["InventoryCompleteRequest"];
                "multipart/form-data": components["schemas"]["InventoryCompleteRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Inventory"];
                };
            };
        };
    };
    inventories_start_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this инвентаризация. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Inventory"];
                };
            };
        };
    };
    movements_list: {
        parameters: {
            query?: {
                /** @description Ячейка (откуда или куда) */
                cell?: number;
                created_at_after?: string;
                created_at_before?: string;
                document?: number;
                inventory?: number;
                /**
                 * @description * `income` - Приход по документу
                 *     * `outcome` - Расход по документу
                 *     * `inventory` - Корректировка по инвентаризации
                 *     * `cancel_income` - Отмена прихода
                 *     * `cancel_outcome` - Отмена расхода
                 */
                kind?: "cancel_income" | "cancel_outcome" | "income" | "inventory" | "outcome";
                /** @description Which field to use when ordering the results. */
                ordering?: string;
                /** @description A page number within the paginated result set. */
                page?: number;
                /** @description Number of results to return per page. */
                page_size?: number;
                product?: number;
                product_sku?: string;
                /** @description A search term. */
                search?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedStockMovementList"];
                };
            };
        };
    };
    movements_export_retrieve: {
        parameters: {
            query?: {
                /** @description Формат файла: csv (по умолчанию) или xlsx */
                export?: "csv" | "xlsx";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string;
                };
            };
        };
    };
    movements_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this движение товара. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StockMovement"];
                };
            };
        };
    };
    audit_list: {
        parameters: {
            query?: {
                /**
                 * @description * `created` - Создание
                 *     * `updated` - Изменение
                 *     * `deleted` - Удаление
                 *     * `posted` - Проведение
                 *     * `cancelled` - Отмена
                 *     * `started` - Начало подсчёта
                 *     * `completed` - Завершение подсчёта
                 */
                action?: "cancelled" | "completed" | "created" | "deleted" | "posted" | "started" | "updated";
                actor?: string;
                created_after?: string;
                created_before?: string;
                entity?: string;
                /** @description Which field to use when ordering the results. */
                ordering?: string;
                /** @description A page number within the paginated result set. */
                page?: number;
                /** @description Number of results to return per page. */
                page_size?: number;
                /** @description A search term. */
                search?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedAuditRecordList"];
                };
            };
        };
    };
    audit_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this запись журнала. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuditRecord"];
                };
            };
        };
    };
    employees_list: {
        parameters: {
            query?: {
                /** @description A page number within the paginated result set. */
                page?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedEmployeeList"];
                };
            };
        };
    };
    employees_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EmployeeRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["EmployeeRequest"];
                "multipart/form-data": components["schemas"]["EmployeeRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Employee"];
                };
            };
        };
    };
    employees_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this сотрудник. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Employee"];
                };
            };
        };
    };
    employees_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this сотрудник. */
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EmployeeRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["EmployeeRequest"];
                "multipart/form-data": components["schemas"]["EmployeeRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Employee"];
                };
            };
        };
    };
    employees_destroy: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this сотрудник. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    employees_partial_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this сотрудник. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["PatchedEmployeeRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["PatchedEmployeeRequest"];
                "multipart/form-data": components["schemas"]["PatchedEmployeeRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Employee"];
                };
            };
        };
    };
    departments_list: {
        parameters: {
            query?: {
                /** @description A page number within the paginated result set. */
                page?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedDepartmentList"];
                };
            };
        };
    };
    departments_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DepartmentRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["DepartmentRequest"];
                "multipart/form-data": components["schemas"]["DepartmentRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Department"];
                };
            };
        };
    };
    departments_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this отдел. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Department"];
                };
            };
        };
    };
    departments_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this отдел. */
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DepartmentRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["DepartmentRequest"];
                "multipart/form-data": components["schemas"]["DepartmentRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Department"];
                };
            };
        };
    };
    departments_destroy: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this отдел. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    departments_partial_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description A unique integer value identifying this отдел. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["PatchedDepartmentRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["PatchedDepartmentRequest"];
                "multipart/form-data": components["schemas"]["PatchedDepartmentRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Department"];
                };
            };
        };
    };
}
