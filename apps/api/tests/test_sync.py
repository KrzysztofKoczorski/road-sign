import io
import os
import uuid

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from roadsign_api.database import migrate
from roadsign_api.main import app

NOW = "2026-01-01T10:00:00Z"


@pytest.fixture
def client(monkeypatch, tmp_path):
    url = os.environ.get("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Set TEST_DATABASE_URL to run real PostgreSQL integration tests")
    monkeypatch.setenv("DATABASE_URL", url)
    monkeypatch.setenv("SYNC_TOKEN", "test-token")
    monkeypatch.setenv("IMAGE_DIRECTORY", str(tmp_path))
    migrate()
    with TestClient(app, headers={"Authorization": "Bearer test-token"}) as instance:
        yield instance


def root():
    return f"/api/v1/installations/{uuid.uuid4()}"


def session():
    return {
        "id": "test-session", "revision": 1, "name": "Fixture", "mode": "live",
        "status": "completed", "startedAt": NOW, "finishedAt": NOW,
        "durationSeconds": 0, "distanceKm": 0, "createdAt": NOW, "updatedAt": NOW,
    }


def observation():
    return {
        "id": "test-observation", "sessionId": "test-session", "revision": 1,
        "signCode": "A-7", "signName": "Fixture, not AI output", "category": "warning",
        "confidence": 0.9, "detectedAt": NOW, "latitude": None, "longitude": None,
        "verificationStatus": "pending", "source": "edge-ai", "createdAt": NOW,
        "updatedAt": NOW, "hasImage": True,
    }


def png(color):
    data = io.BytesIO()
    Image.new("RGB", (4, 4), color).save(data, format="PNG")
    return data.getvalue()


def test_postgres_idempotency_and_isolation(client):
    a, b = root(), root()
    assert client.get("/ready").json()["status"] == "ready"
    path = a + "/sessions/test-session"
    obs_path = a + "/observations/test-observation"
    assert client.put(obs_path, json=observation()).status_code == 404
    assert client.put(path, json=session(), headers={"Authorization": "Bearer bad"}).status_code == 401
    assert client.put(path, json=session()).status_code == 200
    assert client.put(path, json=session()).status_code == 200
    assert len(client.get(a + "/sessions").json()) == 1
    assert client.put(b + "/sessions/test-session", json=session()).status_code == 200
    assert client.get(b + "/observations").json() == []
    assert client.put(obs_path, json={**observation(), "confidence": 2}).status_code == 422
    assert client.put(obs_path, json=observation()).status_code == 200
    assert client.put(obs_path, json=observation()).json()["revision"] == 1
    changed = {**observation(), "revision": 2, "notes": "edited", "verificationStatus": "confirmed"}
    assert client.put(obs_path, json=changed).status_code == 200
    assert client.put(obs_path, json=observation()).status_code == 409
    rows = client.get(a + "/observations").json()
    assert len(rows) == 1 and rows[0]["notes"] == "edited"
    assert client.get(b + "/observations").json() == []


def test_postgres_image_lifecycle(client, monkeypatch, tmp_path):
    a = root()
    obs_path = a + "/observations/test-observation"
    image_path = obs_path + "/image"
    client.put(a + "/sessions/test-session", json=session()).raise_for_status()
    client.put(obs_path, json=observation()).raise_for_status()
    first = png("red")
    second = png("blue")
    assert client.put(image_path+"?revision=1", files={"image": ("a.png", b"no", "image/png")}).status_code == 415
    monkeypatch.setenv("MAX_IMAGE_BYTES", "1")
    assert client.put(image_path+"?revision=1", files={"image": ("a.png", first, "image/png")}).status_code == 413
    monkeypatch.delenv("MAX_IMAGE_BYTES")
    for _ in range(2):
        response = client.put(image_path+"?revision=1", files={"image": ("../a.png", first, "image/png")})
        assert response.status_code == 200
    assert len(list(tmp_path.iterdir())) == 1
    assert client.get(image_path).content == first
    client.put(obs_path, json={**observation(), "revision": 2}).raise_for_status()
    assert client.put(image_path+"?revision=1", files={"image": ("a.png", first, "image/png")}).status_code == 409
    client.put(image_path+"?revision=2", files={"image": ("b.png", second, "image/png")}).raise_for_status()
    assert len(list(tmp_path.iterdir())) == 1
    assert client.get(image_path).content == second
    client.put(obs_path, json={**observation(), "revision": 3, "hasImage": False}).raise_for_status()
    client.delete(image_path+"?revision=3").raise_for_status()
    client.delete(image_path+"?revision=3").raise_for_status()
    assert client.get(image_path).status_code == 404
    assert not list(tmp_path.iterdir())
