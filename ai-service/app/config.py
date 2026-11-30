from dataclasses import dataclass
import os


def _is_configured(value: str | None) -> bool:
    if not value:
        return False
    trimmed = value.strip()
    if not trimmed:
        return False
    upper = trimmed.upper()
    return not (upper.startswith("YOUR_") or upper.startswith("REPLACE_") or upper.startswith("PASTE_"))


@dataclass(frozen=True)
class Settings:
    gemini_api_key: str | None
    gemini_model: str
    gemini_embedding_model: str
    ai_service_token: str | None
    request_timeout_seconds: float
    max_retries: int

    @property
    def gemini_configured(self) -> bool:
        return _is_configured(self.gemini_api_key)

    @property
    def token_required(self) -> bool:
        return _is_configured(self.ai_service_token)


def load_settings() -> Settings:
    timeout_raw = os.getenv("AI_REQUEST_TIMEOUT_SECONDS", "20")
    retries_raw = os.getenv("AI_MAX_RETRIES", "2")
    try:
        timeout = max(3.0, min(120.0, float(timeout_raw)))
    except ValueError:
        timeout = 20.0
    try:
        retries = max(0, min(4, int(retries_raw)))
    except ValueError:
        retries = 2

    return Settings(
        gemini_api_key=os.getenv("GEMINI_API_KEY"),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash",
        gemini_embedding_model=os.getenv("GEMINI_EMBEDDING_MODEL", "text-embedding-004").strip() or "text-embedding-004",
        ai_service_token=os.getenv("AI_SERVICE_TOKEN"),
        request_timeout_seconds=timeout,
        max_retries=retries,
    )
