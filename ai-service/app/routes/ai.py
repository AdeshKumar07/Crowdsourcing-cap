from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.config import Settings, load_settings
from app.schemas import (
    ChatRequest,
    ChatResponse,
    ClassifyRequest,
    ClassifyResponse,
    DuplicateDetectRequest,
    DuplicateDetectResponse,
    PrioritizeRequest,
    PrioritizeResponse,
    RecommendUniversitiesRequest,
    RecommendUniversitiesResponse,
)
from app.services.ai_capabilities import (
    chat_with_assistant,
    classify_challenge,
    detect_duplicates,
    prioritize_challenge,
    recommend_universities,
)
from app.services.gemini_client import GeminiClient

router = APIRouter(prefix="/api/ai", tags=["ai"])


def verify_service_token(
    x_ai_service_token: str | None = Header(default=None),
) -> Settings:
    settings = load_settings()
    if settings.token_required and x_ai_service_token != settings.ai_service_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing AI service token.",
        )
    return settings


@router.post("/classify", response_model=ClassifyResponse)
async def classify_endpoint(
    payload: ClassifyRequest,
    settings: Settings = Depends(verify_service_token),
) -> ClassifyResponse:
    client = GeminiClient(settings)
    return await classify_challenge(client, settings, payload)


@router.post("/prioritize", response_model=PrioritizeResponse)
async def prioritize_endpoint(
    payload: PrioritizeRequest,
    settings: Settings = Depends(verify_service_token),
) -> PrioritizeResponse:
    client = GeminiClient(settings)
    return await prioritize_challenge(client, settings, payload)


@router.post("/detect-duplicates", response_model=DuplicateDetectResponse)
async def detect_duplicates_endpoint(
    payload: DuplicateDetectRequest,
    settings: Settings = Depends(verify_service_token),
) -> DuplicateDetectResponse:
    client = GeminiClient(settings)
    return await detect_duplicates(client, settings, payload)


@router.post("/recommend-universities", response_model=RecommendUniversitiesResponse)
async def recommend_universities_endpoint(
    payload: RecommendUniversitiesRequest,
    settings: Settings = Depends(verify_service_token),
) -> RecommendUniversitiesResponse:
    client = GeminiClient(settings)
    return await recommend_universities(client, settings, payload)


@router.post("/chat", response_model=ChatResponse)
async def chat_endpoint(
    payload: ChatRequest,
    settings: Settings = Depends(verify_service_token),
) -> ChatResponse:
    client = GeminiClient(settings)
    return await chat_with_assistant(client, settings, payload)
