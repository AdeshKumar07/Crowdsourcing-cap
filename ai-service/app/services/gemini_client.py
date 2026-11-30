import asyncio
import json
from typing import TypeVar

from pydantic import BaseModel, ValidationError

from app.config import Settings

T = TypeVar("T", bound=BaseModel)


class GeminiNotConfiguredError(Exception):
    pass


class GeminiRateLimitError(Exception):
    pass


class GeminiServiceError(Exception):
    pass


def _is_rate_limit_error(exc: Exception) -> bool:
    text = str(exc).lower()
    return "429" in text or "resource_exhausted" in text or "rate limit" in text or "quota" in text


def _is_transient_error(exc: Exception) -> bool:
    text = str(exc).lower()
    return (
        _is_rate_limit_error(exc)
        or "503" in text
        or "500" in text
        or "unavailable" in text
        or "timeout" in text
    )


class GeminiClient:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def _create_client(self):
        if not self._settings.gemini_configured:
            raise GeminiNotConfiguredError(
                "Gemini API key is not configured on the AI service."
            )
        try:
            from google import genai  # type: ignore import-not-found
        except ImportError as exc:
            raise GeminiServiceError(
                "google-genai SDK is not installed in the AI service environment."
            ) from exc
        return genai.Client(api_key=self._settings.gemini_api_key)

    async def generate_structured(
        self,
        *,
        system_instruction: str,
        user_content: str,
        response_schema: type[T],
    ) -> T:
        from google.genai import types  # type: ignore import-not-found

        client = self._create_client()
        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            response_schema=response_schema,
            temperature=0.2,
        )

        last_exc: Exception | None = None
        for attempt in range(self._settings.max_retries + 1):
            try:
                response = await asyncio.wait_for(
                    client.aio.models.generate_content(
                        model=self._settings.gemini_model,
                        contents=user_content,
                        config=config,
                    ),
                    timeout=self._settings.request_timeout_seconds,
                )
                raw_text = getattr(response, "text", None)
                if not raw_text:
                    raise GeminiServiceError("Gemini returned an empty response.")
                parsed_json = json.loads(raw_text)
                return response_schema.model_validate(parsed_json)
            except (asyncio.TimeoutError, TimeoutError) as exc:
                last_exc = exc
                if attempt < self._settings.max_retries:
                    await asyncio.sleep(0.5 * (2**attempt))
                    continue
                raise GeminiServiceError("Gemini API request timed out.") from exc
            except (json.JSONDecodeError, ValidationError) as exc:
                raise GeminiServiceError("Gemini returned an invalid structured response.") from exc
            except Exception as exc:
                last_exc = exc
                if _is_transient_error(exc) and attempt < self._settings.max_retries:
                    await asyncio.sleep(0.6 * (2**attempt))
                    continue
                if _is_rate_limit_error(exc):
                    raise GeminiRateLimitError("Gemini API rate limit exceeded. Try again later.") from exc
                raise GeminiServiceError("Gemini API request failed.") from exc

        raise GeminiServiceError("Gemini API request failed.") from last_exc

    async def embed_texts(self, texts: list[str]) -> list[list[float]]:
        client = self._create_client()
        try:
            response = await asyncio.wait_for(
                client.aio.models.embed_content(
                    model=self._settings.gemini_embedding_model,
                    contents=texts,
                ),
                timeout=self._settings.request_timeout_seconds,
            )
            embeddings = getattr(response, "embeddings", None) or []
            return [list(item.values) for item in embeddings if getattr(item, "values", None)]
        except (asyncio.TimeoutError, TimeoutError) as exc:
            raise GeminiServiceError("Gemini embedding request timed out.") from exc
        except Exception as exc:
            if _is_rate_limit_error(exc):
                raise GeminiRateLimitError("Gemini API rate limit exceeded.") from exc
            raise GeminiServiceError("Gemini embedding request failed.") from exc
