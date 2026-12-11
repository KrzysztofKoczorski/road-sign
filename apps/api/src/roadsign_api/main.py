from fastapi import FastAPI

app = FastAPI(title="RoadSign API", version="0.1.0")


@app.get("/health", tags=["system"])
def health() -> dict[str, str]:
    """Process liveness only; no database or AI readiness check."""
    return {"status": "ok", "service": "roadsign-api"}
