"""Exercise the running CI Compose stack over HTTP; never run against production."""
import json
import os
import struct
import subprocess
import urllib.request
import uuid
import zlib

BASE = "http://127.0.0.1:8000"
TOKEN = os.environ["SYNC_TOKEN"]
ROOT = f"/api/v1/installations/{uuid.uuid4()}"
NOW = "2026-01-01T10:00:00Z"


def request(path, method="GET", body=None, content_type=None):
    headers = {"Authorization": f"Bearer {TOKEN}"}
    if content_type:
        headers["Content-Type"] = content_type
    req = urllib.request.Request(BASE + path, data=body, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=15) as result:
        return result.read()


def put(path, payload):
    return json.loads(request(path, "PUT", json.dumps(payload).encode(), "application/json"))


def chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))


def png():
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(b"\x00\xff\x00\x00"))
        + chunk(b"IEND", b"")
    )


def main():
    assert json.loads(request("/health"))["status"] == "ok"
    assert json.loads(request("/ready"))["database"] == "available"
    session = {
        "id": "ci-session", "revision": 1, "name": "Synthetic CI fixture",
        "mode": "live", "status": "completed", "startedAt": NOW,
        "finishedAt": NOW, "durationSeconds": 0, "distanceKm": 0,
        "createdAt": NOW, "updatedAt": NOW,
    }
    observation = {
        "id": "ci-observation", "sessionId": "ci-session", "revision": 1,
        "signCode": "A-7", "signName": "Synthetic fixture, not AI output",
        "category": "warning", "confidence": 0.9, "detectedAt": NOW,
        "latitude": None, "longitude": None, "verificationStatus": "pending",
        "source": "edge-ai", "createdAt": NOW, "updatedAt": NOW, "hasImage": True,
    }
    for _ in range(2):
        assert put(ROOT + "/sessions/ci-session", session)["accepted"]
        assert put(ROOT + "/observations/ci-observation", observation)["accepted"]

    image = png()
    boundary = "roadsign-ci-boundary"
    multipart = (
        f'--{boundary}\r\nContent-Disposition: form-data; name="image"; filename="test.png"\r\n'
        "Content-Type: image/png\r\n\r\n"
    ).encode() + image + f"\r\n--{boundary}--\r\n".encode()
    image_path = ROOT + "/observations/ci-observation/image"
    for _ in range(2):
        ack = json.loads(request(
            image_path + "?revision=1", "PUT", multipart,
            f"multipart/form-data; boundary={boundary}",
        ))
        assert ack["revision"] == 1
    assert request(image_path) == image

    sql = (
        "SELECT count(*) FROM traffic_sign_observations WHERE "
        f"installation_id='{ROOT.rsplit('/', 1)[-1]}'::uuid AND id='ci-observation';"
    )
    count = subprocess.check_output(
        ["docker", "compose", "exec", "-T", "db", "psql", "-U", "roadsign",
         "-d", "roadsign", "-Atc", sql], text=True,
    ).strip()
    assert count == "1"
    subprocess.run(["docker", "compose", "restart", "api"], check=True)
    subprocess.run(["docker", "compose", "up", "-d", "--wait", "api"], check=True)
    assert len(json.loads(request(ROOT + "/sessions"))) == 1
    assert len(json.loads(request(ROOT + "/observations"))) == 1
    assert request(image_path) == image
    print("Compose HTTP/SQL smoke: readiness, idempotency, image, restart passed.")


if __name__ == "__main__":
    main()
