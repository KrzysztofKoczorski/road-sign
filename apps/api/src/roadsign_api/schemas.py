from datetime import datetime, timezone
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

Identifier = Annotated[str, Field(min_length=1, max_length=160, pattern=r"^[a-zA-Z0-9_-]+$")]
Revision = Annotated[int, Field(ge=1, le=9007199254740991)]
Unit = Annotated[float, Field(ge=0, le=1, allow_inf_nan=False)]


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    @model_validator(mode="after")
    def utc_dates(self):
        for key in type(self).model_fields:
            value = getattr(self, key)
            if isinstance(value, datetime):
                if value.utcoffset() is None:
                    raise ValueError("Timezone required")
                setattr(self, key, value.astimezone(timezone.utc))
        return self


class Session(Contract):
    id: Identifier
    revision: Revision
    name: str = Field(min_length=1, max_length=200)
    mode: Literal["demo", "live"]
    status: Literal["active", "paused", "completed", "cancelled"]
    startedAt: datetime
    finishedAt: datetime | None = None
    durationSeconds: int = Field(ge=0)
    distanceKm: float = Field(ge=0)
    createdAt: datetime
    updatedAt: datetime


class Box(Contract):
    x: Unit
    y: Unit
    width: float = Field(gt=0, le=1)
    height: float = Field(gt=0, le=1)

    @model_validator(mode="after")
    def bounds(self):
        if self.x + self.width > 1.000001 or self.y + self.height > 1.000001:
            raise ValueError("Bounding box outside frame")
        return self


class Observation(Contract):
    id: Identifier
    sessionId: Identifier
    revision: Revision
    signCode: str = Field(min_length=1, max_length=100)
    signName: str = Field(min_length=1, max_length=200)
    category: Literal["warning", "prohibition", "mandatory", "information"]
    value: float | None = None
    confidence: Unit
    detectedAt: datetime
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    verificationStatus: Literal["pending", "confirmed", "rejected"]
    source: Literal["simulation", "edge-ai"]
    notes: str | None = Field(default=None, max_length=5000)
    corrected: bool = False
    createdAt: datetime
    updatedAt: datetime
    modelVersion: str | None = None
    modelClassId: int | None = Field(default=None, ge=0)
    gpsAccuracyMeters: float | None = Field(default=None, ge=0)
    gpsTimestamp: datetime | None = None
    gpsStatus: Literal["missing", "stale", "low-accuracy", "ready"] | None = None
    boundingBox: Box | None = None
    imageSource: Literal["camera", "manual"] | None = None
    hasImage: bool = False

    @model_validator(mode="after")
    def coordinates(self):
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("Coordinate pair required")
        return self


class Ack(Contract):
    id: Identifier
    revision: Revision
    accepted: Literal[True] = True
