import hashlib
import hmac
import io
import os
import uuid
from pathlib import Path
from typing import Annotated

import psycopg
from fastapi import Depends, FastAPI, File, Header, HTTPException, Query, UploadFile
from fastapi.responses import JSONResponse, Response
from PIL import Image, UnidentifiedImageError
from psycopg.types.json import Jsonb

from .database import connect
from .schemas import Ack, Identifier, Observation, Revision, Session

app = FastAPI(title="RoadSign API", version="1.0.0")


@app.get("/health", tags=["system"])
def health() -> dict[str, str]:
    return {"status": "ok", "service": "roadsign-api"}


@app.exception_handler(psycopg.Error)
async def database_error(_request, _exc):
    return JSONResponse(status_code=503, content={"detail": "Database unavailable"})


@app.get("/ready", tags=["system"])
def ready():
    with connect() as db:
        row = db.execute("SELECT version FROM schema_migrations WHERE version=1").fetchone()
        if not row:
            raise HTTPException(503, "Migration required")
    return {"status": "ready", "database": "available"}


def authorize(authorization: Annotated[str | None, Header()] = None):
    token = os.environ.get("SYNC_TOKEN", "")
    if not token and os.environ.get("ALLOW_INSECURE_LOCAL_SYNC") != "1":
        raise HTTPException(503, "Synchronization authentication not configured")
    if token and not hmac.compare_digest(authorization or "", "Bearer " + token):
        raise HTTPException(401, "Invalid access token")


AUTH = [Depends(authorize)]
ROOT = "/api/v1/installations/{installation_id}"
SESSION = ROOT + "/sessions/{id}"
OBS = ROOT + "/observations/{id}"


def conflict():
    raise HTTPException(409, "Stale revision or incompatible payload")


def ack(id, revision):
    return Ack(id=id, revision=revision)


@app.put(SESSION, response_model=Ack, dependencies=AUTH)
def save_session(installation_id: uuid.UUID, id: Identifier, session: Session):
    if id != session.id:
        raise HTTPException(422, "ID mismatch")
    payload = session.model_dump(mode="json")
    with connect() as db:
        db.execute("INSERT INTO installations VALUES (%s) ON CONFLICT DO NOTHING", (installation_id,))
        db.execute(
            "INSERT INTO driving_sessions VALUES (%s,%s,%s,%s) ON CONFLICT DO NOTHING",
            (installation_id, id, session.revision, Jsonb(payload)),
        )
        old = db.execute(
            "SELECT revision,payload FROM driving_sessions WHERE installation_id=%s AND id=%s FOR UPDATE",
            (installation_id, id),
        ).fetchone()
        if old["revision"] > session.revision or (
            old["revision"] == session.revision and old["payload"] != payload
        ):
            conflict()
        if old["payload"]["mode"] != session.mode:
            conflict()
        db.execute(
            "UPDATE driving_sessions SET revision=%s,payload=%s WHERE installation_id=%s AND id=%s",
            (session.revision, Jsonb(payload), installation_id, id),
        )
    return ack(id, session.revision)


@app.put(OBS, response_model=Ack, dependencies=AUTH)
def save_observation(installation_id: uuid.UUID, id: Identifier, observation: Observation):
    if id != observation.id:
        raise HTTPException(422, "ID mismatch")
    payload = observation.model_dump(mode="json")
    with connect() as db:
        session = db.execute(
            "SELECT payload FROM driving_sessions WHERE installation_id=%s AND id=%s",
            (installation_id, observation.sessionId),
        ).fetchone()
        if not session:
            raise HTTPException(404, "Session not found")
        if (session["payload"]["mode"] == "demo") != (observation.source == "simulation"):
            raise HTTPException(422, "Source does not match session mode")
        db.execute(
            "INSERT INTO traffic_sign_observations VALUES (%s,%s,%s,%s,%s) ON CONFLICT DO NOTHING",
            (installation_id, id, observation.sessionId, observation.revision, Jsonb(payload)),
        )
        old = db.execute(
            "SELECT revision,payload,session_id FROM traffic_sign_observations "
            "WHERE installation_id=%s AND id=%s FOR UPDATE", (installation_id, id),
        ).fetchone()
        if (
            old["session_id"] != observation.sessionId
            or old["payload"]["source"] != observation.source
            or old["payload"]["confidence"] != observation.confidence
            or old["revision"] > observation.revision
            or (old["revision"] == observation.revision and old["payload"] != payload)
        ):
            conflict()
        db.execute(
            "UPDATE traffic_sign_observations SET revision=%s,payload=%s WHERE installation_id=%s AND id=%s",
            (observation.revision, Jsonb(payload), installation_id, id),
        )
    return ack(id, observation.revision)


@app.get(ROOT + "/sessions", dependencies=AUTH)
def sessions(installation_id: uuid.UUID):
    with connect() as db:
        rows = db.execute("SELECT payload FROM driving_sessions WHERE installation_id=%s", (installation_id,))
        return [row["payload"] for row in rows]


@app.get(SESSION, dependencies=AUTH)
def get_session(installation_id: uuid.UUID, id: Identifier):
    with connect() as db:
        row = db.execute(
            "SELECT payload FROM driving_sessions WHERE installation_id=%s AND id=%s", (installation_id, id),
        ).fetchone()
        if not row:
            raise HTTPException(404, "Session not found")
        return row["payload"]


@app.get(ROOT + "/observations", dependencies=AUTH)
def observations(installation_id: uuid.UUID, sessionId: Identifier | None = None):
    with connect() as db:
        rows = db.execute(
            "SELECT o.payload, i.revision AS image_revision, i.filename IS NOT NULL AS image_available "
            "FROM traffic_sign_observations o LEFT JOIN observation_images i "
            "ON i.installation_id=o.installation_id AND i.observation_id=o.id "
            "WHERE o.installation_id=%s AND (%s::text IS NULL OR o.session_id=%s)",
            (installation_id, sessionId, sessionId),
        )
        return [
            {**row["payload"], "imageRevision": row["image_revision"],
             "imageAvailable": bool(row["image_available"])} for row in rows
        ]


def image_dir():
    return Path(os.environ.get("IMAGE_DIRECTORY", "/app/images"))


def change_image(installation_id, id, revision, data=None, mime=None):
    digest = hashlib.sha256(data).hexdigest() if data is not None else None
    new_file = None
    previous = None
    try:
        with connect() as db:
            obs = db.execute(
                "SELECT revision,payload FROM traffic_sign_observations "
                "WHERE installation_id=%s AND id=%s FOR UPDATE", (installation_id, id),
            ).fetchone()
            if not obs:
                raise HTTPException(404, "Observation not found")
            if obs["revision"] != revision or obs["payload"]["hasImage"] != (data is not None):
                conflict()
            old = db.execute(
                "SELECT * FROM observation_images WHERE installation_id=%s AND observation_id=%s",
                (installation_id, id),
            ).fetchone()
            if old and old["revision"] == revision:
                if old["digest"] != digest:
                    conflict()
                return ack(id, revision)
            if old:
                previous = old["filename"]
            if data is not None:
                directory = image_dir()
                directory.mkdir(parents=True, exist_ok=True)
                new_file = directory / uuid.uuid4().hex
                with new_file.open("xb") as target:
                    target.write(data)
                    target.flush()
                    os.fsync(target.fileno())
            db.execute(
                "INSERT INTO observation_images VALUES (%s,%s,%s,%s,%s,%s) "
                "ON CONFLICT (installation_id,observation_id) DO UPDATE SET "
                "revision=excluded.revision,filename=excluded.filename,mime=excluded.mime,digest=excluded.digest",
                (installation_id, id, revision, new_file.name if new_file else None, mime, digest),
            )
    except OSError as exc:
        # Keep new file if commit outcome is ambiguous; never delete a potentially committed image.
        raise HTTPException(503, "Image storage unavailable") from exc
    if previous:
        try:
            (image_dir() / previous).unlink(missing_ok=True)
        except OSError:
            pass
    return ack(id, revision)


@app.put(OBS + "/image", response_model=Ack, dependencies=AUTH)
def upload_image(
    installation_id: uuid.UUID, id: Identifier, revision: Annotated[Revision, Query()],
    image: Annotated[UploadFile, File()],
):
    limit = int(os.environ.get("MAX_IMAGE_BYTES", str(15 * 1024 * 1024)))
    data = image.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, "Image too large")
    try:
        with Image.open(io.BytesIO(data)) as decoded:
            mime = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}.get(decoded.format)
            if not mime:
                raise HTTPException(415, "Unsupported image format")
            decoded.verify()
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError, Image.DecompressionBombError) as exc:
        raise HTTPException(415, "Invalid image") from exc
    return change_image(installation_id, id, revision, data, mime)


@app.delete(OBS + "/image", response_model=Ack, dependencies=AUTH)
def delete_image(installation_id: uuid.UUID, id: Identifier, revision: Annotated[Revision, Query()]):
    return change_image(installation_id, id, revision)


@app.get(OBS + "/image", dependencies=AUTH)
def get_image(installation_id: uuid.UUID, id: Identifier):
    with connect() as db:
        row = db.execute(
            "SELECT filename,mime FROM observation_images WHERE installation_id=%s AND observation_id=%s FOR SHARE",
            (installation_id, id),
        ).fetchone()
        if not row or not row["filename"]:
            raise HTTPException(404, "Image not found")
        try:
            data = (image_dir() / row["filename"]).read_bytes()
        except FileNotFoundError as exc:
            raise HTTPException(404, "Image not found") from exc
    return Response(content=data, media_type=row["mime"])
