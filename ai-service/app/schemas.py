from typing import Literal
from pydantic import BaseModel, Field


PriorityLiteral = Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]


class CategoryOption(BaseModel):
    id: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=180)
    slug: str = Field(min_length=1, max_length=180)
    description: str | None = Field(default=None, max_length=1000)


class ClassifyRequest(BaseModel):
    challenge_id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=3, max_length=240)
    description: str = Field(min_length=10, max_length=20000)
    categories: list[CategoryOption] = Field(min_length=1, max_length=50)


class ClassifyResponse(BaseModel):
    suggested_category_id: str | None = None
    suggested_category: str
    confidence: float = Field(ge=0.0, le=1.0)
    reasoning: str
    keywords: list[str] = Field(default_factory=list)
    needs_human_review: bool
    model_name: str
    model_version: str


class PrioritizeRequest(BaseModel):
    challenge_id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=3, max_length=240)
    description: str = Field(min_length=10, max_length=20000)
    category_name: str | None = Field(default=None, max_length=180)
    location_summary: str | None = Field(default=None, max_length=400)
    attachment_count: int = Field(default=0, ge=0)


class PrioritizeResponse(BaseModel):
    suggested_priority: PriorityLiteral
    confidence: float = Field(ge=0.0, le=1.0)
    reasoning: str
    impact_summary: str
    risk_indicators: list[str] = Field(default_factory=list)
    insufficient_information: bool
    model_name: str
    model_version: str


class CandidateChallenge(BaseModel):
    id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=240)
    description: str = Field(min_length=1, max_length=4000)
    category_name: str | None = Field(default=None, max_length=180)
    location_summary: str | None = Field(default=None, max_length=400)


class DuplicateDetectRequest(BaseModel):
    source_challenge_id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=3, max_length=240)
    description: str = Field(min_length=10, max_length=20000)
    category_name: str | None = Field(default=None, max_length=180)
    location_summary: str | None = Field(default=None, max_length=400)
    candidates: list[CandidateChallenge] = Field(default_factory=list, max_length=50)


class DuplicateCandidateMatch(BaseModel):
    candidate_challenge_id: str
    similarity_score: float = Field(ge=0.0, le=1.0)
    explanation: str


class DuplicateDetectResponse(BaseModel):
    matches: list[DuplicateCandidateMatch] = Field(default_factory=list)
    model_name: str
    model_version: str


class UniversityCandidate(BaseModel):
    id: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=240)
    country: str = Field(min_length=1, max_length=100)
    region: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    departments: list[str] = Field(default_factory=list)
    expertise: list[str] = Field(default_factory=list)
    past_team_count: int = Field(default=0, ge=0)


class RecommendUniversitiesRequest(BaseModel):
    challenge_id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=3, max_length=240)
    description: str = Field(min_length=10, max_length=20000)
    category_name: str | None = Field(default=None, max_length=180)
    location_summary: str | None = Field(default=None, max_length=400)
    tags: list[str] = Field(default_factory=list)
    universities: list[UniversityCandidate] = Field(default_factory=list, max_length=50)


class UniversityRecommendation(BaseModel):
    university_id: str
    score: float = Field(ge=0.0, le=1.0)
    relevant_expertise: list[str] = Field(default_factory=list)
    match_explanation: str
    missing_capabilities: list[str] = Field(default_factory=list)


class RecommendUniversitiesResponse(BaseModel):
    recommendations: list[UniversityRecommendation] = Field(default_factory=list)
    model_name: str
    model_version: str


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=1500)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    current_path: str | None = Field(default=None, max_length=120)
    user_role: str | None = Field(default=None, max_length=60)
    history: list[ChatMessage] = Field(default_factory=list, max_length=8)


class ChatResponse(BaseModel):
    reply: str
    model_name: str
    model_version: str
