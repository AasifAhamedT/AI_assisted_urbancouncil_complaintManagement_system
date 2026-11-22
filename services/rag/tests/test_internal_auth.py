import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import app


@pytest.mark.parametrize("path", ["/v1/classify", "/v1/query", "/v1/documents",
                                 "/v1/documents/unknown/deactivate", "/docs", "/openapi.json"])
def test_unauthorized_calls_rejected_before_body_parsing(path: str) -> None:
    response = TestClient(app).post(path, content=b"invalid JSON",
        headers={"content-type": "application/json", "x-request-id": "unauthorized-test"})
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "SERVICE_AUTH_REQUIRED"
    assert response.json()["error"]["requestId"] == "unauthorized-test"


def test_wrong_token_and_missing_configuration_fail_closed(monkeypatch: pytest.MonkeyPatch) -> None:
    client = TestClient(app)
    assert client.get("/v1/documents",
        headers={"x-internal-service-token": "wrong-token"}).status_code == 401
    monkeypatch.setattr("app.internal_auth.get_settings",
        lambda: Settings(_env_file=None, internal_service_token=""))
    response = client.get("/v1/documents")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "SERVICE_AUTH_NOT_CONFIGURED"
    assert client.get("/health").status_code == 200
