import json
import os
from fastapi.testclient import TestClient

from app.main import app


def test_health_and_request_id_and_token_redaction(caplog):
    os.environ["AI_SERVICE_TOKEN"] = "test-internal-secret-token"
    os.environ["GEMINI_API_KEY"] = "test-gemini-secret-key"

    client = TestClient(app)
    res = client.get("/health", headers={"X-Request-Id": "ai-corr-1"})
    assert res.status_code == 200
    assert res.headers.get("X-Request-Id") == "ai-corr-1"
    assert res.json()["status"] == "ok"

    # Unauthenticated AI call must fail with 401 and never leak secrets in response
    unauth = client.post(
        "/api/ai/classify",
        json={
            "challenge_id": "11111111-1111-4111-8111-111111111111",
            "title": "Test",
            "description": "Test description",
            "categories": [{"id": "22222222-2222-4222-8222-222222222222", "name": "Water", "slug": "water"}],
        },
    )
    assert unauth.status_code == 401
    assert "test-internal-secret-token" not in unauth.text
    assert "test-gemini-secret-key" not in unauth.text
    assert "test-internal-secret-token" not in caplog.text
    assert "test-gemini-secret-key" not in caplog.text
