import time
import uuid

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse

from app.config import load_settings
from app.logging_config import get_ai_logger
from app.routes.ai import router as ai_router
from app.services.gemini_client import (
    GeminiNotConfiguredError,
    GeminiRateLimitError,
    GeminiServiceError,
)

app = FastAPI(title="Societal Challenge AI Service", version="0.2.0")
logger = get_ai_logger()


@app.middleware("http")
async def request_logging_middleware(request: Request, call_next):
    started = time.perf_counter()
    request_id = request.headers.get("x-request-id") or str(uuid.uuid4())
    settings = load_settings()
    provider_status = "configured" if settings.gemini_configured else "unconfigured"

    response = await call_next(request)
    duration_ms = round((time.perf_counter() - started) * 1000, 2)
    response.headers["X-Request-Id"] = request_id

    error_category = None
    if response.status_code >= 500:
        error_category = "ai_provider_error"
    elif response.status_code == 401:
        error_category = "auth_error"
    elif response.status_code >= 400:
        error_category = "client_error"

    is_health = request.url.path == "/health" and response.status_code < 400
    log_fn = logger.error if response.status_code >= 500 else logger.warning if response.status_code >= 400 else logger.debug if is_health else logger.info
    log_fn(
        f"{request.method} {request.url.path} {response.status_code}",
        extra={
            "requestId": request_id,
            "method": request.method,
            "endpoint": request.url.path,
            "status": response.status_code,
            "durationMs": duration_ms,
            "aiProviderStatus": provider_status,
            "errorCategory": error_category,
        },
    )
    return response


@app.exception_handler(GeminiNotConfiguredError)
async def handle_gemini_not_configured(_request: Request, exc: GeminiNotConfiguredError) -> JSONResponse:
    return JSONResponse(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, content={"detail": str(exc)})


@app.exception_handler(GeminiRateLimitError)
async def handle_gemini_rate_limit(_request: Request, exc: GeminiRateLimitError) -> JSONResponse:
    return JSONResponse(status_code=status.HTTP_429_TOO_MANY_REQUESTS, content={"detail": str(exc)})


@app.exception_handler(GeminiServiceError)
async def handle_gemini_service_error(_request: Request, exc: GeminiServiceError) -> JSONResponse:
    return JSONResponse(status_code=status.HTTP_502_BAD_GATEWAY, content={"detail": str(exc)})


@app.get("/health")
def health() -> dict[str, object]:
    settings = load_settings()
    return {
        "status": "ok",
        "geminiConfigured": settings.gemini_configured,
        "model": settings.gemini_model,
    }


app.include_router(ai_router)
