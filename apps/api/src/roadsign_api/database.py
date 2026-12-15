"""Versioned PostgreSQL schema and short-lived transactions."""
import os

import psycopg
from psycopg.rows import dict_row

SCHEMA = """
CREATE TABLE IF NOT EXISTS installations (
    id UUID PRIMARY KEY
);
CREATE TABLE IF NOT EXISTS driving_sessions (
    installation_id UUID NOT NULL REFERENCES installations(id),
    id TEXT NOT NULL, revision BIGINT NOT NULL CHECK (revision > 0),
    payload JSONB NOT NULL CHECK (payload->>'mode' IN ('demo','live')),
    PRIMARY KEY (installation_id, id)
);
CREATE TABLE IF NOT EXISTS traffic_sign_observations (
    installation_id UUID NOT NULL, id TEXT NOT NULL, session_id TEXT NOT NULL,
    revision BIGINT NOT NULL CHECK (revision > 0),
    payload JSONB NOT NULL CHECK ((payload->>'confidence')::numeric BETWEEN 0 AND 1),
    PRIMARY KEY (installation_id, id),
    FOREIGN KEY (installation_id, session_id)
        REFERENCES driving_sessions(installation_id, id)
);
CREATE INDEX IF NOT EXISTS observations_session
    ON traffic_sign_observations(installation_id, session_id);
CREATE TABLE IF NOT EXISTS observation_images (
    installation_id UUID NOT NULL, observation_id TEXT NOT NULL,
    revision BIGINT NOT NULL CHECK (revision > 0),
    filename TEXT, mime TEXT, digest TEXT,
    PRIMARY KEY (installation_id, observation_id),
    FOREIGN KEY (installation_id, observation_id)
        REFERENCES traffic_sign_observations(installation_id, id)
);
"""


def connect():
    return psycopg.connect(
        os.environ.get("DATABASE_URL", "postgresql://roadsign:roadsign_dev@localhost:5432/roadsign"),
        connect_timeout=3,
        row_factory=dict_row,
    )


def migrate():
    with connect() as db:
        db.execute("SELECT pg_advisory_xact_lock(514001)")
        db.execute("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY)")
        if not db.execute("SELECT version FROM schema_migrations WHERE version=1").fetchone():
            db.execute(SCHEMA)
            db.execute("INSERT INTO schema_migrations VALUES (1)")


if __name__ == "__main__":
    migrate()
