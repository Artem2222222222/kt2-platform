"""Валидаторы загружаемых файлов.

Проверка на сервере обязательна: `accept` в HTML-форме и `accept` в React —
это подсказка браузеру, а не защита. Файл можно отправить и мимо формы.
"""

from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError

#: Расширения, которые склад принимает как скан сопроводительного документа.
ALLOWED_ATTACHMENT_EXTENSIONS = ("pdf", "png", "jpg", "jpeg", "txt", "csv")


def validate_attachment_size(value) -> None:
    """Отклонить вложение больше лимита из настроек.

    Размер берётся у самого файла: `value.size` у UploadedFile — это уже
    посчитанный размер, читать файл целиком не нужно.
    """
    limit_mb = settings.WAREHOUSE_ATTACHMENT_MAX_MB
    if value.size > limit_mb * 1024 * 1024:
        raise ValidationError(f"Файл больше {limit_mb} МБ.")


def validate_attachment_extension(value) -> None:
    """Отклонить вложение с недопустимым расширением.

    Сравниваем расширение в нижнем регистре: `SCAN.PDF` — тот же pdf.
    """
    extension = Path(value.name).suffix.lstrip(".").lower()
    if extension not in ALLOWED_ATTACHMENT_EXTENSIONS:
        allowed = ", ".join(ALLOWED_ATTACHMENT_EXTENSIONS)
        raise ValidationError(f"Недопустимый тип файла. Разрешены: {allowed}.")
