from hmac import compare_digest

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from app.config import get_settings


class InternalServiceAuthMiddleware:
    """Authenticate the gateway before parsing a body or invoking a provider."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and scope["path"] not in {"/health", "/ready"}:
            expected = get_settings().internal_service_token.get_secret_value()
            supplied = dict(scope.get("headers", [])).get(b"x-internal-service-token", b"")
            configured = len(expected) >= 32
            if not configured or not compare_digest(supplied, expected.encode("utf-8")):
                response = JSONResponse(
                    status_code=401 if configured else 503,
                    content={"error": {
                        "code": "SERVICE_AUTH_REQUIRED" if configured else "SERVICE_AUTH_NOT_CONFIGURED",
                        "message": "A valid internal service credential is required."
                        if configured else "Internal service authentication is not configured.",
                        "requestId": scope.get("state", {}).get("request_id", "unknown"),
                    }},
                )
                await response(scope, receive, send)
                return
        await self.app(scope, receive, send)
