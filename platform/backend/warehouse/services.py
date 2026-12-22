"""Сервисный слой склада.

Всё, что меняет несколько объектов сразу, живёт здесь и только здесь:
проведение документа (остатки + история + журнал статусов), отмена проведённого
документа (возврат остатков), инвентаризация (корректировка остатков + документ
расхождений). Каждая операция — `transaction.atomic`, строки остатков берутся
`select_for_update`, поэтому две одновременные отгрузки одного товара не могут
списать его дважды.

Сложная часть варианта — подбор ячеек при расходе — реализована в
`pick_cells`/`_outcome_candidates`: товар уходит сначала из ячеек с меньшим
остатком, чтобы в ячейках не оставалось «хвостов» по несколько единиц.
"""

import logging
from collections import defaultdict
from decimal import Decimal

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from audit.models import AuditAction
from audit.services import log_process

from .enums import (
    DocumentStatus,
    DocumentType,
    InventoryStatus,
    LineDirection,
    MovementKind,
)
from .errors import WarehouseError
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
from .workflow import check_transition

logger = logging.getLogger(__name__)

ZERO = Decimal("0")

#: Префиксы номеров документов по типам.
NUMBER_PREFIXES = {
    DocumentType.INCOME: "IN",
    DocumentType.OUTCOME: "OUT",
    DocumentType.ADJUSTMENT: "ADJ",
}


# --------------------------------------------------------------------------- #
# Номера документов
# --------------------------------------------------------------------------- #


def _next_number(model, prefix: str) -> str:
    """Следующий номер вида «IN-2026-0007» для текущего года.

    Гонка двух одновременных созданий закрыта уникальным индексом на `number`:
    второй запрос получит IntegrityError, а не создаст дубль.
    """
    pattern = f"{prefix}-{timezone.localdate().year}-"
    last = (
        model.objects.filter(number__startswith=pattern)
        .order_by("-number")
        .values_list("number", flat=True)
        .first()
    )
    sequence = int(last.rsplit("-", 1)[1]) + 1 if last else 1
    return f"{pattern}{sequence:04d}"


def next_document_number(doc_type: str) -> str:
    """Следующий номер складского документа."""
    return _next_number(Document, NUMBER_PREFIXES[doc_type])


def next_inventory_number() -> str:
    """Следующий номер инвентаризации."""
    return _next_number(Inventory, "INV")


# --------------------------------------------------------------------------- #
# Блокировки
# --------------------------------------------------------------------------- #


def _lock_stock(product_ids, cell_ids) -> dict[tuple[int, int], StockItem]:
    """Заблокировать строки остатков по парам «товар + ячейка».

    `order_by("pk")` — чтобы две транзакции, задевающие одни и те же строки,
    брали блокировки в одном порядке и не устраивали взаимоблокировку.
    """
    items = (
        StockItem.objects.select_for_update()
        .filter(product_id__in=product_ids, cell_id__in=cell_ids)
        .order_by("pk")
    )
    return {(item.product_id, item.cell_id): item for item in items}


def _lock_cells(cell_ids) -> dict[int, WarehouseCell]:
    """Заблокировать ячейки: вместимость проверяется по актуальному остатку."""
    cells = WarehouseCell.objects.select_for_update().filter(pk__in=cell_ids).order_by("pk")
    return {cell.pk: cell for cell in cells}


def _load_lines(document) -> list[DocumentLine]:
    """Строки документа вместе с товаром и ячейкой — без N+1."""
    lines = list(
        document.lines.select_related("product", "cell").order_by("pk"),
    )
    if not lines:
        raise WarehouseError("Документ без строк проводить нельзя.")
    return lines


# --------------------------------------------------------------------------- #
# Подбор ячеек при расходе — сложная часть варианта
# --------------------------------------------------------------------------- #


def _outcome_candidates(items: list[StockItem], preferred_cell_id: int | None) -> list[StockItem]:
    """Порядок списания: сначала ячейки с меньшим остатком.

    Если кладовщик указал ячейку в строке, она идёт первой — но не единственной:
    остаток добирается из следующих по возрастанию. Именно этот порядок не даёт
    «хвостам» по 1–2 единицы расползаться по всему складу.
    """
    if preferred_cell_id is None:
        return items
    return sorted(
        items,
        key=lambda item: (
            item.cell_id != preferred_cell_id,
            item.quantity,
            item.cell.code,
        ),
    )


def pick_cells(product: Product, quantity: Decimal, *, preferred_cell=None) -> list[dict]:
    """Спланировать списание, ничего не меняя: из каких ячеек и сколько уйдёт.

    Нужна фронтенду, чтобы показать кладовщику будущий подбор до проведения,
    и тестам, чтобы проверить порядок ячеек без побочных эффектов.
    """
    if quantity <= ZERO:
        raise WarehouseError("Количество должно быть больше нуля.")
    items = list(
        StockItem.objects.filter(product=product, quantity__gt=ZERO)
        .select_related("cell")
        .order_by("quantity", "cell__code", "pk"),
    )
    available = sum((item.quantity for item in items), ZERO)
    if available < quantity:
        raise WarehouseError(
            f"Недостаточно товара «{product.name}» ({product.sku}): "
            f"требуется {quantity}, на складе {available}."
        )
    plan: list[dict] = []
    remaining = quantity
    for item in _outcome_candidates(items, preferred_cell.pk if preferred_cell else None):
        if remaining <= ZERO:
            break
        take = min(item.quantity, remaining)
        plan.append({"cell": item.cell, "quantity": take})
        remaining -= take
    return plan


# --------------------------------------------------------------------------- #
# Создание и правка документов
# --------------------------------------------------------------------------- #


@transaction.atomic
def create_document(
    *,
    doc_type: str,
    author,
    lines: list[dict],
    comment: str = "",
    number: str = "",
    attachment=None,
) -> Document:
    """Создать черновик документа вместе со строками.

    Документ расхождений руками не создаётся: его формирует инвентаризация,
    иначе в базе появился бы «документ расхождений» без расхождений.
    """
    if doc_type == DocumentType.ADJUSTMENT:
        raise WarehouseError(
            "Документ расхождений создаётся автоматически при завершении инвентаризации."
        )
    if not lines:
        raise WarehouseError("Документ без строк создать нельзя.")

    number = (number or "").strip() or next_document_number(doc_type)
    if Document.objects.filter(number=number).exists():
        raise WarehouseError(f"Документ с номером «{number}» уже существует.")

    document = Document.objects.create(
        number=number,
        doc_type=doc_type,
        author=author,
        comment=comment,
        attachment=attachment,
    )
    # Направление строки однозначно определяется типом документа: у прихода
    # товар приходит, у расхода — уходит. Пользователь это поле не задаёт.
    direction = LineDirection.IN if doc_type == DocumentType.INCOME else LineDirection.OUT
    DocumentLine.objects.bulk_create(
        DocumentLine(
            document=document,
            product=line["product"],
            cell=line.get("cell"),
            quantity=line["quantity"],
            direction=direction,
        )
        for line in lines
    )
    DocumentStatusLog.objects.create(
        document=document,
        from_status="",
        to_status=DocumentStatus.DRAFT,
        changed_by=author,
        comment="Документ создан",
    )
    logger.info("Создан документ %s (%s), автор: %s", document.number, doc_type, author)
    return document


@transaction.atomic
def update_document(
    document: Document,
    *,
    lines: list[dict] | None = None,
    comment: str | None = None,
    attachment=None,
) -> Document:
    """Изменить черновик. Проведённый документ править нельзя — только отменить."""
    document = Document.objects.select_for_update().get(pk=document.pk)
    if not document.is_editable:
        raise WarehouseError(
            f"Документ «{document.number}» в статусе «{document.get_status_display()}» "
            "править нельзя: изменения допустимы только в черновике."
        )
    if comment is not None:
        document.comment = comment
    if attachment is not None:
        document.attachment = attachment
    document.save(update_fields=["comment", "attachment"])
    if lines is not None:
        if not lines:
            raise WarehouseError("Документ без строк сохранить нельзя.")
        direction = (
            LineDirection.IN if document.doc_type == DocumentType.INCOME else LineDirection.OUT
        )
        document.lines.all().delete()
        DocumentLine.objects.bulk_create(
            DocumentLine(
                document=document,
                product=line["product"],
                cell=line.get("cell"),
                quantity=line["quantity"],
                direction=direction,
            )
            for line in lines
        )
    return document


# --------------------------------------------------------------------------- #
# Проведение документа
# --------------------------------------------------------------------------- #


@transaction.atomic
def post_document(document: Document, *, user, comment: str = "") -> Document:
    """Провести документ: изменить остатки, записать историю и журнал статусов.

    Вся операция — одна транзакция. Если хотя бы по одной строке не хватает
    товара, WarehouseError откатывает всё: ни остатки, ни движения, ни статус
    не меняются. Это и проверяет тест «транзакционная операция с откатом».
    """
    # Статус читаем по свежей заблокированной строке, а не по объекту из памяти:
    # между загрузкой и проведением документ мог изменить кто-то другой.
    document = Document.objects.select_for_update().get(pk=document.pk)
    check_transition(document, DocumentStatus.POSTED, user)
    lines = _load_lines(document)

    if document.doc_type == DocumentType.INCOME:
        _post_income(document, lines, user)
    elif document.doc_type == DocumentType.OUTCOME:
        _post_outcome(document, lines, user)
    else:
        raise WarehouseError("Документ этого типа проводится только инвентаризацией.")

    document.status = DocumentStatus.POSTED
    document.posted_at = timezone.now()
    document.save(update_fields=["status", "posted_at"])
    DocumentStatusLog.objects.create(
        document=document,
        from_status=DocumentStatus.DRAFT,
        to_status=DocumentStatus.POSTED,
        changed_by=user,
        comment=comment or "Документ проведён",
    )
    # Журнал аудита: смена статуса не пишется сигналом (поле в process_fields),
    # поэтому запись о переходе делает сервис — вместе с автором и комментарием.
    log_process(action=AuditAction.POSTED, instance=document, comment=comment, actor=user)
    logger.info("Проведён документ %s, пользователь: %s", document.number, user)
    return document


def _post_income(document: Document, lines: list[DocumentLine], user) -> None:
    """Приход: увеличить остатки в указанных ячейках."""
    missing = [line.product.sku for line in lines if line.cell_id is None]
    if missing:
        raise WarehouseError(
            "В строках прихода должна быть указана ячейка. Нет ячейки у: " + ", ".join(missing)
        )

    cell_ids = {line.cell_id for line in lines}
    product_ids = {line.product_id for line in lines}
    cells = _lock_cells(cell_ids)
    stock = _lock_stock(product_ids, cell_ids)

    # Текущая загрузка ячеек считается по уже заблокированным строкам,
    # поэтому проверка вместимости не делает лишних запросов.
    used: dict[int, Decimal] = defaultdict(lambda: ZERO)
    for item in stock.values():
        used[item.cell_id] += item.quantity

    for line in lines:
        cell = cells[line.cell_id]
        if cell.capacity is not None and used[cell.pk] + line.quantity > cell.capacity:
            raise WarehouseError(
                f"Ячейка «{cell.code}» вмещает не больше {cell.capacity}: "
                f"сейчас там {used[cell.pk]}, добавляем {line.quantity}."
            )
        key = (line.product_id, line.cell_id)
        item = stock.get(key)
        if item is None:
            item = StockItem.objects.create(
                product_id=line.product_id,
                cell_id=line.cell_id,
                quantity=ZERO,
            )
            stock[key] = item
        item.quantity += line.quantity
        item.save(update_fields=["quantity", "updated_at"])
        used[cell.pk] += line.quantity
        StockMovement.objects.create(
            kind=MovementKind.INCOME,
            product_id=line.product_id,
            cell_to_id=line.cell_id,
            quantity=line.quantity,
            document=document,
            created_by=user,
            comment=f"Приход по документу {document.number}",
        )


def _post_outcome(document: Document, lines: list[DocumentLine], user) -> None:
    """Расход: списать товар, подбирая ячейки по возрастанию остатка."""
    product_ids = {line.product_id for line in lines}
    required: dict[int, Decimal] = defaultdict(lambda: ZERO)
    for line in lines:
        required[line.product_id] += line.quantity

    # Блокируем все непустые остатки нужных товаров и сразу сортируем их
    # по возрастанию количества — это и есть порядок подбора ячеек.
    items = list(
        StockItem.objects.select_for_update()
        .filter(product_id__in=product_ids, quantity__gt=ZERO)
        .select_related("cell")
        .order_by("quantity", "cell__code", "pk"),
    )
    by_product: dict[int, list[StockItem]] = defaultdict(list)
    for item in items:
        by_product[item.product_id].append(item)

    products = {p.pk: p for p in Product.objects.filter(pk__in=product_ids)}
    for product_id, need in required.items():
        available = sum((item.quantity for item in by_product[product_id]), ZERO)
        if available < need:
            product = products[product_id]
            raise WarehouseError(
                f"Недостаточно товара «{product.name}» ({product.sku}): "
                f"требуется {need}, на складе {available}."
            )

    for line in lines:
        remaining = line.quantity
        candidates = _outcome_candidates(by_product[line.product_id], line.cell_id)
        for item in candidates:
            if remaining <= ZERO:
                break
            if item.quantity <= ZERO:
                continue
            take = min(item.quantity, remaining)
            item.quantity -= take
            item.save(update_fields=["quantity", "updated_at"])
            remaining -= take
            StockMovement.objects.create(
                kind=MovementKind.OUTCOME,
                product_id=line.product_id,
                cell_from_id=item.cell_id,
                quantity=take,
                document=document,
                created_by=user,
                comment=f"Расход по документу {document.number}",
            )
        if remaining > ZERO:
            # Сюда попасть нельзя: наличие проверено выше по тем же заблокированным
            # строкам. Проверка оставлена как страховка от будущих правок.
            raise WarehouseError(
                f"Не удалось подобрать ячейки для товара «{line.product.name}»: "
                f"не хватает {remaining}."
            )


# --------------------------------------------------------------------------- #
# Отмена документа
# --------------------------------------------------------------------------- #


@transaction.atomic
def cancel_document(document: Document, *, user, comment: str = "") -> Document:
    """Отменить документ. Отмена проведённого возвращает остатки на склад."""
    document = Document.objects.select_for_update().get(pk=document.pk)
    check_transition(document, DocumentStatus.CANCELLED, user)
    if document.doc_type == DocumentType.ADJUSTMENT:
        raise WarehouseError(
            "Документ расхождений отменить нельзя: он фиксирует результат инвентаризации."
        )

    if document.status == DocumentStatus.POSTED:
        if document.doc_type == DocumentType.INCOME:
            _revert_income(document, user)
        else:
            _revert_outcome(document, user)

    old_status = document.status
    document.status = DocumentStatus.CANCELLED
    document.cancelled_at = timezone.now()
    document.save(update_fields=["status", "cancelled_at"])
    DocumentStatusLog.objects.create(
        document=document,
        from_status=old_status,
        to_status=DocumentStatus.CANCELLED,
        changed_by=user,
        comment=comment or "Документ отменён",
    )
    log_process(action=AuditAction.CANCELLED, instance=document, comment=comment, actor=user)
    logger.info("Отменён документ %s, пользователь: %s", document.number, user)
    return document


def _revert_income(document: Document, user) -> None:
    """Отмена прихода: снять со ячеек то, что по ним пришло.

    Если товар уже израсходован, отменить приход нельзя — иначе остаток ушёл бы
    в минус. Пользователь получает понятное объяснение вместо IntegrityError.
    """
    lines = _load_lines(document)
    cell_ids = {line.cell_id for line in lines if line.cell_id}
    product_ids = {line.product_id for line in lines}
    stock = _lock_stock(product_ids, cell_ids)
    for line in lines:
        item = stock.get((line.product_id, line.cell_id))
        current = item.quantity if item else ZERO
        if current < line.quantity:
            raise WarehouseError(
                f"Нельзя отменить приход: товара «{line.product.name}» "
                f"в ячейке «{line.cell.code}» осталось {current}, "
                f"а приход был {line.quantity}."
            )
        item.quantity = current - line.quantity
        item.save(update_fields=["quantity", "updated_at"])
        StockMovement.objects.create(
            kind=MovementKind.CANCEL_INCOME,
            product_id=line.product_id,
            cell_from_id=line.cell_id,
            quantity=line.quantity,
            document=document,
            created_by=user,
            comment=f"Отмена прихода по документу {document.number}",
        )


def _revert_outcome(document: Document, user) -> None:
    """Отмена расхода: вернуть товар ровно в те ячейки, откуда он ушёл.

    Источник истины — история движений, а не строки документа: при подборе
    одна строка расхода могла разойтись по нескольким ячейкам.
    """
    rows = (
        document.movements.filter(kind=MovementKind.OUTCOME)
        .values("product_id", "cell_from_id")
        .annotate(total=Sum("quantity"))
        .order_by("product_id", "cell_from_id")
    )
    for row in rows:
        item = (
            StockItem.objects.select_for_update()
            .filter(product_id=row["product_id"], cell_id=row["cell_from_id"])
            .first()
        )
        if item is None:
            item = StockItem.objects.create(
                product_id=row["product_id"],
                cell_id=row["cell_from_id"],
                quantity=ZERO,
            )
        item.quantity += row["total"]
        item.save(update_fields=["quantity", "updated_at"])
        StockMovement.objects.create(
            kind=MovementKind.CANCEL_OUTCOME,
            product_id=row["product_id"],
            cell_to_id=row["cell_from_id"],
            quantity=row["total"],
            document=document,
            created_by=user,
            comment=f"Возврат при отмене расхода {document.number}",
        )


# --------------------------------------------------------------------------- #
# Инвентаризация
# --------------------------------------------------------------------------- #


@transaction.atomic
def start_inventory(inventory: Inventory, *, user) -> Inventory:
    """Начать инвентаризацию: зафиксировать учётные количества по позициям."""
    inventory = Inventory.objects.select_for_update().get(pk=inventory.pk)
    if inventory.status != InventoryStatus.DRAFT:
        raise WarehouseError(
            f"Начать можно только инвентаризацию в черновике, "
            f"а она в статусе «{inventory.get_status_display()}»."
        )

    cell_ids = list(inventory.cells.values_list("pk", flat=True))
    stock = (
        StockItem.objects.filter(quantity__gt=ZERO)
        .select_related("product", "cell")
        .order_by("cell__code", "product__sku")
    )
    if cell_ids:
        stock = stock.filter(cell_id__in=cell_ids)

    InventoryLine.objects.bulk_create(
        [
            InventoryLine(
                inventory=inventory,
                product_id=item.product_id,
                cell_id=item.cell_id,
                expected_quantity=item.quantity,
            )
            for item in stock
        ],
        ignore_conflicts=True,
    )
    inventory.status = InventoryStatus.IN_PROGRESS
    inventory.started_at = timezone.now()
    inventory.save(update_fields=["status", "started_at"])
    log_process(action=AuditAction.STARTED, instance=inventory, actor=user)
    logger.info("Начата инвентаризация %s, пользователь: %s", inventory.number, user)
    return inventory


@transaction.atomic
def complete_inventory(
    inventory: Inventory,
    *,
    user,
    actuals: dict[int, Decimal],
    comment: str = "",
) -> Inventory:
    """Завершить инвентаризацию: применить фактические количества.

    `actuals` — словарь «id позиции → фактическое количество». Позиции, которых
    в словаре нет, считаются пересчитанными без расхождения.

    Возвращает инвентаризацию; созданный документ расхождений доступен как
    `inventory.discrepancy_document`.
    """
    inventory = Inventory.objects.select_for_update().get(pk=inventory.pk)
    if inventory.status != InventoryStatus.IN_PROGRESS:
        raise WarehouseError(
            "Завершить можно только инвентаризацию в работе. Сначала вызовите «начать»."
        )
    lines = list(inventory.lines.select_related("product", "cell").order_by("pk"))
    if not lines:
        raise WarehouseError("В инвентаризации нет позиций: нечего завершать.")

    unknown = set(actuals) - {line.pk for line in lines}
    if unknown:
        raise WarehouseError("В инвентаризации нет позиций с переданными идентификаторами.")

    for line in lines:
        actual = actuals.get(line.pk, line.expected_quantity)
        if actual < ZERO:
            raise WarehouseError(
                f"Фактическое количество для «{line.product.sku}» "
                f"в ячейке «{line.cell.code}» не может быть отрицательным."
            )
        line.actual_quantity = actual

    product_ids = {line.product_id for line in lines}
    cell_ids = {line.cell_id for line in lines}
    stock = _lock_stock(product_ids, cell_ids)

    discrepancies: list[tuple[InventoryLine, Decimal]] = []
    for line in lines:
        key = (line.product_id, line.cell_id)
        item = stock.get(key)
        # Учётное количество перечитываем на момент завершения: между стартом
        # и завершением по ячейке могли пройти другие документы, и расхождение
        # должно считаться от того, что лежит сейчас.
        current = item.quantity if item else ZERO
        line.expected_quantity = current
        difference = line.actual_quantity - current
        if difference == ZERO:
            continue
        if item is None:
            item = StockItem.objects.create(
                product_id=line.product_id,
                cell_id=line.cell_id,
                quantity=line.actual_quantity,
            )
            stock[key] = item
        else:
            item.quantity = line.actual_quantity
            item.save(update_fields=["quantity", "updated_at"])
        StockMovement.objects.create(
            kind=MovementKind.INVENTORY,
            product_id=line.product_id,
            cell_from_id=line.cell_id if difference < ZERO else None,
            cell_to_id=line.cell_id if difference > ZERO else None,
            quantity=abs(difference),
            inventory=inventory,
            created_by=user,
            comment=f"Инвентаризация {inventory.number}",
        )
        discrepancies.append((line, difference))

    InventoryLine.objects.bulk_update(lines, ["expected_quantity", "actual_quantity"])

    if discrepancies:
        inventory.discrepancy_document = _create_discrepancy_document(
            inventory, discrepancies, user
        )
    inventory.status = InventoryStatus.COMPLETED
    inventory.completed_at = timezone.now()
    if comment:
        inventory.comment = (inventory.comment + "\n" + comment).strip()
    inventory.save(
        update_fields=["status", "completed_at", "comment", "discrepancy_document"],
    )
    logger.info(
        "Завершена инвентаризация %s: расхождений %s, пользователь: %s",
        inventory.number,
        len(discrepancies),
        user,
    )
    log_process(action=AuditAction.COMPLETED, instance=inventory, comment=comment, actor=user)
    return inventory


def _create_discrepancy_document(
    inventory: Inventory,
    discrepancies: list[tuple[InventoryLine, Decimal]],
    user,
) -> Document:
    """Создать проведённый документ расхождений по итогам инвентаризации.

    Документ создаётся сразу проведённым: остатки уже скорректированы, и
    «черновик расхождений» ничего не значил бы. Отменить его нельзя — иначе
    результат инвентаризации разошёлся бы с остатками.
    """
    document = Document.objects.create(
        number=next_document_number(DocumentType.ADJUSTMENT),
        doc_type=DocumentType.ADJUSTMENT,
        status=DocumentStatus.POSTED,
        author=user,
        comment=f"Расхождения инвентаризации {inventory.number}",
        posted_at=timezone.now(),
    )
    DocumentLine.objects.bulk_create(
        DocumentLine(
            document=document,
            product_id=line.product_id,
            cell_id=line.cell_id,
            quantity=abs(difference),
            direction=LineDirection.IN if difference > ZERO else LineDirection.OUT,
        )
        for line, difference in discrepancies
    )
    DocumentStatusLog.objects.create(
        document=document,
        from_status="",
        to_status=DocumentStatus.POSTED,
        changed_by=user,
        comment="Создан автоматически при завершении инвентаризации",
    )
    return document


@transaction.atomic
def cancel_inventory(inventory: Inventory, *, user, comment: str = "") -> Inventory:
    """Отменить инвентаризацию. Остатки не трогаем: до завершения они не менялись."""
    inventory = Inventory.objects.select_for_update().get(pk=inventory.pk)
    if inventory.status == InventoryStatus.COMPLETED:
        raise WarehouseError(
            "Завершённую инвентаризацию отменить нельзя: остатки уже скорректированы."
        )
    if inventory.status == InventoryStatus.CANCELLED:
        raise WarehouseError("Инвентаризация уже отменена.")
    inventory.status = InventoryStatus.CANCELLED
    if comment:
        inventory.comment = (inventory.comment + "\n" + comment).strip()
    inventory.save(update_fields=["status", "comment"])
    log_process(action=AuditAction.CANCELLED, instance=inventory, comment=comment, actor=user)
    logger.info("Отменена инвентаризация %s, пользователь: %s", inventory.number, user)
    return inventory


@transaction.atomic
def add_inventory_line(inventory: Inventory, *, product: Product, cell: WarehouseCell, actual=None):
    """Добавить позицию вручную — для товара, найденного не там, где он учтён."""
    inventory = Inventory.objects.select_for_update().get(pk=inventory.pk)
    if not inventory.is_editable:
        raise WarehouseError(
            f"Инвентаризация в статусе «{inventory.get_status_display()}» не редактируется."
        )
    item = StockItem.objects.filter(product=product, cell=cell).first()
    expected = item.quantity if item else ZERO
    line, created = InventoryLine.objects.get_or_create(
        inventory=inventory,
        product=product,
        cell=cell,
        defaults={"expected_quantity": expected, "actual_quantity": actual},
    )
    if not created:
        raise WarehouseError("Такая позиция в инвентаризации уже есть.")
    return line
