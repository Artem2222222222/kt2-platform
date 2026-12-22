"""Серверные выгрузки: CSV, XLSX и печатная форма документа (расширение Р4).

Файлы формирует сервер: клиент получает готовый документ и только сохраняет его.
Выгрузки уважают те же фильтры и права, что и списки, — они строятся по тому же
`queryset`, что и постраничный вывод, поэтому «видно в списке» и «попадёт в файл»
совпадают.
"""

from __future__ import annotations

import csv
from decimal import Decimal
from io import BytesIO, StringIO

from django.http import HttpResponse
from django.template.loader import render_to_string
from django.utils import timezone
from openpyxl import Workbook
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.worksheet import Worksheet

#: Форматы выгрузки, которые понимает API.
CSV = "csv"
XLSX = "xlsx"
EXPORT_FORMATS = (CSV, XLSX)

XLSX_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _dated(stem: str, extension: str) -> str:
    """Имя файла с датой: выгрузки за разные дни не перезаписывают друг друга."""
    return f"{stem}-{timezone.localdate():%Y-%m-%d}.{extension}"


def csv_response(*, stem: str, header: list[str], rows: list[list]) -> HttpResponse:
    """CSV с BOM: без него Excel открывает русский текст «кракозябрами»."""
    buffer = StringIO()
    writer = csv.writer(buffer, delimiter=";", lineterminator="\r\n")
    writer.writerow(header)
    # CSV — текстовый формат: числа уходят строками, Excel разберёт их сам.
    writer.writerows([[_csv_cell(value) for value in row] for row in rows])

    response = HttpResponse(
        "\ufeff" + buffer.getvalue(),
        content_type="text/csv; charset=utf-8",
    )
    response["Content-Disposition"] = f'attachment; filename="{_dated(stem, CSV)}"'
    return response


def _fill_sheet(sheet: Worksheet, header: list[str], rows: list[list]) -> None:
    """Заголовок, строки, ширины колонок и «закреплённая» шапка."""
    sheet.append(header)
    for row in rows:
        sheet.append([_xlsx_cell(value) for value in row])
    # Числа остаются числами: по количеству в Excel считают формулы.
    for row in sheet.iter_rows(min_row=2):
        for cell in row:
            if isinstance(cell.value, float):
                cell.number_format = "#,##0.###"
    for index, title in enumerate(header, start=1):
        longest = max(
            [len(str(title))] + [len(str(row[index - 1])) for row in rows if len(row) >= index]
        )
        sheet.column_dimensions[get_column_letter(index)].width = min(48, longest + 2)
    sheet.freeze_panes = "A2"


def xlsx_response(*, stem: str, title: str, header: list[str], rows: list[list]) -> HttpResponse:
    """XLSX: числа остаются числами, поэтому файл можно считать формулами."""
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = title[:31]  # ограничение Excel на длину имени листа
    _fill_sheet(sheet, header, rows)

    buffer = BytesIO()
    workbook.save(buffer)
    response = HttpResponse(buffer.getvalue(), content_type=XLSX_CONTENT_TYPE)
    response["Content-Disposition"] = f'attachment; filename="{_dated(stem, XLSX)}"'
    return response


def export_response(
    *,
    export_format: str,
    stem: str,
    title: str,
    header: list[str],
    rows: list[list],
) -> HttpResponse:
    """Выбирает формат выгрузки; по умолчанию — CSV."""
    if export_format == XLSX:
        return xlsx_response(stem=stem, title=title, header=header, rows=rows)
    return csv_response(stem=stem, header=header, rows=rows)


# --------------------------------------------------------------------------- #
# Наборы данных для выгрузок
# --------------------------------------------------------------------------- #


def document_rows(documents) -> tuple[list[str], list[list]]:
    """Документы: то же, что видно в списке, плюс количество по строкам."""
    header = [
        "Номер",
        "Тип",
        "Статус",
        "Автор",
        "Позиций",
        "Всего, количество",
        "Создан",
        "Проведён",
        "Отменён",
        "Комментарий",
    ]
    rows = [
        [
            document.number,
            document.get_doc_type_display(),
            document.get_status_display(),
            document.author.username,
            document.lines.count(),
            # В списке количество уже посчитано аннотацией: без неё выгрузка
            # сделала бы отдельный запрос на каждую строку.
            document.lines_total
            if getattr(document, "lines_total", None) is not None
            else document.total_quantity(),
            _moment(document.created_at),
            _moment(document.posted_at),
            _moment(document.cancelled_at),
            document.comment,
        ]
        for document in documents
    ]
    return header, rows


def stock_rows(items) -> tuple[list[str], list[list]]:
    """Остатки по ячейкам."""
    header = ["Артикул", "Товар", "Единица", "Ячейка", "Зона", "Количество", "Обновлён"]
    rows = [
        [
            item.product.sku,
            item.product.name,
            item.product.get_unit_display(),
            item.cell.code,
            item.cell.zone,
            item.quantity,
            _moment(item.updated_at),
        ]
        for item in items
    ]
    return header, rows


def movement_rows(movements) -> tuple[list[str], list[list]]:
    """История движения товара."""
    header = [
        "Когда",
        "Артикул",
        "Товар",
        "Причина",
        "Количество",
        "Откуда",
        "Куда",
        "Документ",
        "Кто выполнил",
        "Комментарий",
    ]
    rows = [
        [
            _moment(movement.created_at),
            movement.product.sku,
            movement.product.name,
            movement.get_kind_display(),
            movement.quantity,
            movement.cell_from.code if movement.cell_from else "",
            movement.cell_to.code if movement.cell_to else "",
            movement.document.number if movement.document else "",
            movement.created_by.username if movement.created_by else "система",
            movement.comment,
        ]
        for movement in movements
    ]
    return header, rows


def _moment(value) -> str:
    """Дата и время в локальной зоне: в файле должно быть привычное время."""
    if value is None:
        return ""
    return timezone.localtime(value).strftime("%d.%m.%Y %H:%M")


def _csv_cell(value) -> str:
    """Значение для CSV: пустое — пустая строка, остальное — как есть текстом."""
    return "" if value is None else str(value)


def _xlsx_cell(value):
    """Значение для Excel: Decimal превращается в число, чтобы считались формулы."""
    if isinstance(value, Decimal):
        return float(value)
    return value


# --------------------------------------------------------------------------- #
# Печатная форма документа
# --------------------------------------------------------------------------- #


def document_print_response(document) -> HttpResponse:
    """Печатная форма документа: HTML формирует сервер, браузер печатает в PDF.

    Готовый PDF на сервере потребовал бы тяжёлой библиотеки вёрстки; печатная
    форма с отдельными стилями даёт тот же результат средствами браузера и
    остаётся читаемой, если PDF не нужен.
    """
    html = render_to_string(
        "warehouse/document_print.html",
        {
            "document": document,
            "lines": document.lines.select_related("product", "cell"),
            "history": document.history.select_related("changed_by"),
            "printed_at": timezone.localtime(),
        },
    )
    response = HttpResponse(html, content_type="text/html; charset=utf-8")
    response["Content-Disposition"] = f'inline; filename="document-{document.number}.html"'
    return response
