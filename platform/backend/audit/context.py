"""Кто выполняет действие прямо сейчас.

Сигналы Django не знают о запросе, поэтому middleware запоминает **запрос**,
а обработчики читают пользователя отсюда.

Запрос, а не пользователь: middleware выполняется до того, как DRF проверит
JWT, поэтому в момент входа в обработчик `request.user` ещё анонимный. DRF
при аутентификации записывает пользователя и в исходный запрос, так что чтение
«по требованию» — уже во время изменения — даёт правильного автора.

ContextVar, а не глобальная переменная: значение своё для каждого потока и
каждой асинхронной задачи.
"""

from contextvars import ContextVar, Token

_current_request: ContextVar[object | None] = ContextVar("audit_current_request", default=None)


def set_current_request(request) -> Token:
    """Запоминает запрос и возвращает токен для сброса."""
    return _current_request.set(request)


def reset_current_request(token: Token) -> None:
    """Возвращает прежнее значение: запрос закончился."""
    _current_request.reset(token)


def get_current_user():
    """Автор текущего запроса или None (команда управления, фоновая задача)."""
    request = _current_request.get()
    user = getattr(request, "user", None)
    return user if getattr(user, "is_authenticated", False) else None
