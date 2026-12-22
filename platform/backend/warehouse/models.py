"""Модели склада (WMS): товары, ячейки, остатки, документы, инвентаризация, история.

Девять собственных моделей:

| Модель            | Что описывает                                              |
|-------------------|------------------------------------------------------------|
| `Product`         | товар: артикул, название, единица измерения                |
| `WarehouseCell`   | ячейка хранения: код, зона, вместимость                    |
| `StockItem`       | остаток товара в конкретной ячейке (уникальная пара)       |
| `Document`        | приход/расход: тип, статус, номер, дата, автор             |
| `DocumentLine`    | строка документа: товар, количество, ячейка, направление   |
| `DocumentStatusLog` | журнал переходов автомата: кто, когда, из чего в что     |
| `Inventory`       | инвентаризация: номер, статус, охваченные ячейки (M2M)     |
| `InventoryLine`   | фактическое количество и расхождение по позиции            |
| `StockMovement`   | история движения товара: кто, когда, что, откуда, куда     |

Ограничения уровня базы (не только валидация в форме):

* `stock_item_unique_product_cell` — в ячейке одна строка остатка на товар;
* `stock_item_quantity_non_negative` — остаток не бывает отрицательным;
* `document_line_quantity_positive` — строка документа не бывает нулевой;
* `warehouse_cell_capacity_positive` — вместимость ячейки положительна;
* `product_sku_not_blank` — артикул не пустой;
* `stock_movement_quantity_positive` — движение нулевой величины бессмысленно;
* `stock_movement_has_side` — у движения есть хотя бы одна сторона (откуда/куда);
* `inventory_line_actual_non_negative` — фактическое количество не отрицательно.
"""

from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import Q

from .enums import (
    DocumentStatus,
    DocumentType,
    InventoryStatus,
    LineDirection,
    MovementKind,
    ProductUnit,
)
from .validators import validate_attachment_extension, validate_attachment_size

#: Разрядность количеств. Три знака после запятой — чтобы хранить и штуки, и килограммы.
QUANTITY_DIGITS = 12
QUANTITY_PLACES = 3


class Product(models.Model):
    """Товар — то, что лежит на складе."""

    sku = models.CharField("Артикул", max_length=32, unique=True)
    name = models.CharField("Название", max_length=200)
    unit = models.CharField(
        "Единица измерения",
        max_length=10,
        choices=ProductUnit.choices,
        default=ProductUnit.PIECE,
    )
    description = models.TextField("Описание", blank=True)
    is_active = models.BooleanField("Активен", default=True)
    created_at = models.DateTimeField("Создан", auto_now_add=True)

    class Meta:
        ordering = ["sku"]
        verbose_name = "товар"
        verbose_name_plural = "товары"
        constraints = [
            models.CheckConstraint(
                condition=~Q(sku=""),
                name="product_sku_not_blank",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.sku} — {self.name}"

    @property
    def total_quantity(self) -> Decimal:
        """Сколько товара на складе суммарно по всем ячейкам."""
        return self.stock_items.aggregate(total=models.Sum("quantity"))["total"] or Decimal("0")


class WarehouseCell(models.Model):
    """Ячейка хранения: адрес, по которому лежит товар."""

    code = models.CharField("Код ячейки", max_length=32, unique=True)
    zone = models.CharField("Зона", max_length=64, db_index=True)
    capacity = models.DecimalField(
        "Вместимость",
        max_digits=QUANTITY_DIGITS,
        decimal_places=QUANTITY_PLACES,
        null=True,
        blank=True,
        help_text="Пусто — без ограничения",
    )
    is_active = models.BooleanField("Активна", default=True)
    created_at = models.DateTimeField("Создана", auto_now_add=True)

    class Meta:
        ordering = ["zone", "code"]
        verbose_name = "ячейка хранения"
        verbose_name_plural = "ячейки хранения"
        constraints = [
            models.CheckConstraint(
                condition=Q(capacity__isnull=True) | Q(capacity__gt=0),
                name="warehouse_cell_capacity_positive",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.zone}/{self.code}"

    @property
    def used_quantity(self) -> Decimal:
        """Сколько всего лежит в ячейке."""
        return self.stock_items.aggregate(total=models.Sum("quantity"))["total"] or Decimal("0")


class StockItem(models.Model):
    """Остаток товара в ячейке. Одна пара «товар + ячейка» — одна строка."""

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="stock_items",
        verbose_name="Товар",
    )
    cell = models.ForeignKey(
        WarehouseCell,
        on_delete=models.CASCADE,
        related_name="stock_items",
        verbose_name="Ячейка",
    )
    quantity = models.DecimalField(
        "Количество",
        max_digits=QUANTITY_DIGITS,
        decimal_places=QUANTITY_PLACES,
        default=Decimal("0"),
    )
    updated_at = models.DateTimeField("Изменён", auto_now=True)

    class Meta:
        ordering = ["product__sku", "cell__code"]
        verbose_name = "остаток в ячейке"
        verbose_name_plural = "остатки в ячейках"
        constraints = [
            # Уникальность пары: без неё один и тот же товар лежал бы в ячейке
            # двумя строками, и «остаток» перестал бы быть однозначным.
            models.UniqueConstraint(
                fields=["product", "cell"],
                name="stock_item_unique_product_cell",
            ),
            # Остаток не может уйти в минус: расход больше остатка отсекается
            # и в сервисе (понятная ошибка), и здесь (последний рубеж).
            models.CheckConstraint(
                condition=Q(quantity__gte=0),
                name="stock_item_quantity_non_negative",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.product.sku} @ {self.cell.code}: {self.quantity}"


class Document(models.Model):
    """Документ прихода или расхода. Статус меняется только через автомат."""

    number = models.CharField("Номер", max_length=32, unique=True)
    doc_type = models.CharField(
        "Тип",
        max_length=16,
        choices=DocumentType.choices,
        db_index=True,
    )
    status = models.CharField(
        "Статус",
        max_length=16,
        choices=DocumentStatus.choices,
        default=DocumentStatus.DRAFT,
        db_index=True,
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="warehouse_documents",
        verbose_name="Автор",
    )
    comment = models.TextField("Комментарий", blank=True)
    # Загрузка файла (Б8): скан накладной. Тип и размер проверяются на сервере.
    attachment = models.FileField(
        "Вложение",
        upload_to="documents/%Y/%m/",
        blank=True,
        validators=[validate_attachment_extension, validate_attachment_size],
    )
    created_at = models.DateTimeField("Создан", auto_now_add=True)
    posted_at = models.DateTimeField("Проведён", null=True, blank=True)
    cancelled_at = models.DateTimeField("Отменён", null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-pk"]
        verbose_name = "документ"
        verbose_name_plural = "документы"
        indexes = [
            models.Index(fields=["doc_type", "status"], name="document_type_status_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.number} ({self.get_doc_type_display()}, {self.get_status_display()})"

    @property
    def is_editable(self) -> bool:
        """Правки допустимы только в черновике."""
        return self.status == DocumentStatus.DRAFT

    def allowed_transitions(self, user) -> list[str]:
        """Статусы, доступные этому пользователю. Делегирует в автомат."""
        from .workflow import allowed_transitions

        return allowed_transitions(self, user)

    def total_quantity(self) -> Decimal:
        """Суммарное количество по строкам — для карточки документа."""
        return self.lines.aggregate(total=models.Sum("quantity"))["total"] or Decimal("0")


class DocumentLine(models.Model):
    """Строка документа: сколько какого товара и по какой ячейке."""

    document = models.ForeignKey(
        Document,
        on_delete=models.CASCADE,
        related_name="lines",
        verbose_name="Документ",
    )
    product = models.ForeignKey(
        Product,
        on_delete=models.PROTECT,
        related_name="document_lines",
        verbose_name="Товар",
    )
    cell = models.ForeignKey(
        WarehouseCell,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="document_lines",
        verbose_name="Ячейка",
        help_text="Для расхода можно не указывать: ячейки подберёт сервис",
    )
    quantity = models.DecimalField(
        "Количество",
        max_digits=QUANTITY_DIGITS,
        decimal_places=QUANTITY_PLACES,
    )
    direction = models.CharField(
        "Направление",
        max_length=3,
        choices=LineDirection.choices,
        default=LineDirection.IN,
        help_text="У прихода всегда «оприходование», у расхода — «списание»",
    )

    class Meta:
        ordering = ["pk"]
        verbose_name = "строка документа"
        verbose_name_plural = "строки документа"
        constraints = [
            models.CheckConstraint(
                condition=Q(quantity__gt=0),
                name="document_line_quantity_positive",
            ),
        ]

    def __str__(self) -> str:
        cell = self.cell.code if self.cell else "подбор"
        return f"{self.product.sku} × {self.quantity} → {cell}"


class DocumentStatusLog(models.Model):
    """Журнал переходов автомата: кто, когда, из какого статуса в какой и почему."""

    document = models.ForeignKey(
        Document,
        on_delete=models.CASCADE,
        related_name="history",
        verbose_name="Документ",
    )
    from_status = models.CharField(
        "Был",
        max_length=16,
        choices=DocumentStatus.choices,
        blank=True,
    )
    to_status = models.CharField("Стал", max_length=16, choices=DocumentStatus.choices)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
        verbose_name="Кто изменил",
    )
    comment = models.CharField("Комментарий", max_length=300, blank=True)
    created_at = models.DateTimeField("Когда", auto_now_add=True)

    class Meta:
        ordering = ["created_at", "pk"]
        verbose_name = "переход статуса документа"
        verbose_name_plural = "журнал статусов документов"

    def __str__(self) -> str:
        return f"{self.document.number}: {self.from_status or '—'} → {self.to_status}"


class Inventory(models.Model):
    """Инвентаризация: пересчёт фактических остатков и документ расхождений."""

    number = models.CharField("Номер", max_length=32, unique=True)
    status = models.CharField(
        "Статус",
        max_length=16,
        choices=InventoryStatus.choices,
        default=InventoryStatus.DRAFT,
        db_index=True,
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="warehouse_inventories",
        verbose_name="Автор",
    )
    # ManyToMany: инвентаризация охватывает несколько ячеек, а одна ячейка
    # попадает в разные инвентаризации. Пустой список — весь склад.
    cells = models.ManyToManyField(
        WarehouseCell,
        blank=True,
        related_name="inventories",
        verbose_name="Проверяемые ячейки",
        help_text="Пусто — инвентаризация по всему складу",
    )
    comment = models.TextField("Комментарий", blank=True)
    # Документ расхождений создаётся при завершении и связывает инвентаризацию
    # с движениями товара: по нему видно, что именно скорректировали.
    discrepancy_document = models.OneToOneField(
        Document,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="source_inventory",
        verbose_name="Документ расхождений",
    )
    created_at = models.DateTimeField("Создана", auto_now_add=True)
    started_at = models.DateTimeField("Начата", null=True, blank=True)
    completed_at = models.DateTimeField("Завершена", null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-pk"]
        verbose_name = "инвентаризация"
        verbose_name_plural = "инвентаризации"

    def __str__(self) -> str:
        return f"Инвентаризация {self.number}"

    @property
    def is_editable(self) -> bool:
        return self.status in {InventoryStatus.DRAFT, InventoryStatus.IN_PROGRESS}


class InventoryLine(models.Model):
    """Позиция инвентаризации: учётное количество, фактическое и расхождение."""

    inventory = models.ForeignKey(
        Inventory,
        on_delete=models.CASCADE,
        related_name="lines",
        verbose_name="Инвентаризация",
    )
    product = models.ForeignKey(
        Product,
        on_delete=models.PROTECT,
        related_name="inventory_lines",
        verbose_name="Товар",
    )
    cell = models.ForeignKey(
        WarehouseCell,
        on_delete=models.PROTECT,
        related_name="inventory_lines",
        verbose_name="Ячейка",
    )
    expected_quantity = models.DecimalField(
        "По учёту",
        max_digits=QUANTITY_DIGITS,
        decimal_places=QUANTITY_PLACES,
        default=Decimal("0"),
    )
    actual_quantity = models.DecimalField(
        "Фактически",
        max_digits=QUANTITY_DIGITS,
        decimal_places=QUANTITY_PLACES,
        null=True,
        blank=True,
        help_text="Пусто — ещё не пересчитано",
    )

    class Meta:
        ordering = ["cell__code", "product__sku"]
        verbose_name = "позиция инвентаризации"
        verbose_name_plural = "позиции инвентаризации"
        constraints = [
            models.UniqueConstraint(
                fields=["inventory", "product", "cell"],
                name="inventory_line_unique_position",
            ),
            models.CheckConstraint(
                condition=Q(actual_quantity__isnull=True) | Q(actual_quantity__gte=0),
                name="inventory_line_actual_non_negative",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.product.sku} @ {self.cell.code}: {self.expected_quantity}"

    @property
    def difference(self) -> Decimal:
        """Расхождение «факт − учёт». Пусто, пока факт не введён."""
        if self.actual_quantity is None:
            return Decimal("0")
        return self.actual_quantity - self.expected_quantity


class StockMovement(models.Model):
    """История движения товара: кто, когда, что, откуда, куда и сколько."""

    kind = models.CharField("Причина", max_length=16, choices=MovementKind.choices, db_index=True)
    product = models.ForeignKey(
        Product,
        on_delete=models.PROTECT,
        related_name="movements",
        verbose_name="Товар",
    )
    cell_from = models.ForeignKey(
        WarehouseCell,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="movements_out",
        verbose_name="Откуда",
    )
    cell_to = models.ForeignKey(
        WarehouseCell,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="movements_in",
        verbose_name="Куда",
    )
    quantity = models.DecimalField(
        "Количество",
        max_digits=QUANTITY_DIGITS,
        decimal_places=QUANTITY_PLACES,
    )
    document = models.ForeignKey(
        Document,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="movements",
        verbose_name="Документ",
    )
    inventory = models.ForeignKey(
        Inventory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="movements",
        verbose_name="Инвентаризация",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
        verbose_name="Кто выполнил",
    )
    comment = models.CharField("Комментарий", max_length=300, blank=True)
    created_at = models.DateTimeField("Когда", auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "-pk"]
        verbose_name = "движение товара"
        verbose_name_plural = "история движения товара"
        indexes = [
            models.Index(fields=["product", "-created_at"], name="movement_product_time_idx"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(quantity__gt=0),
                name="stock_movement_quantity_positive",
            ),
            # Движение без обеих сторон ничего не описывает: либо откуда-то,
            # либо куда-то товар всё равно переместился.
            models.CheckConstraint(
                condition=Q(cell_from__isnull=False) | Q(cell_to__isnull=False),
                name="stock_movement_has_side",
            ),
        ]

    def __str__(self) -> str:
        source = self.cell_from.code if self.cell_from else "—"
        target = self.cell_to.code if self.cell_to else "—"
        return f"{self.product.sku}: {source} → {target} ({self.quantity})"
