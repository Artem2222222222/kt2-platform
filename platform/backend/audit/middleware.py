"""Middleware, который делает текущего пользователя доступным сигналам аудита."""

from .context import reset_current_request, set_current_request


class AuditActorMiddleware:
    """Кладёт запрос в контекст на время обработки.

    В контекст идёт сам запрос, а не пользователь: DRF аутентифицирует клиента
    уже внутри представления (по JWT из заголовка), и к этому моменту
    `request.user` в middleware ещё анонимный. Пользователь читается позже —
    тогда, когда действие действительно записывается в журнал.

    Ставится после `AuthenticationMiddleware`, чтобы сессионный вход (в том
    числе в admin-панели) тоже был виден.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        token = set_current_request(request)
        try:
            return self.get_response(request)
        finally:
            reset_current_request(token)
