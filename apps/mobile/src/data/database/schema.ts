export const schemaVersion = 3;
export const schema = `
CREATE TABLE driving_sessions (
 id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, mode TEXT NOT NULL CHECK(mode IN ('demo','live')),
 status TEXT NOT NULL CHECK(status IN ('active','paused','completed','cancelled')),
 started_at TEXT NOT NULL, finished_at TEXT, duration_seconds INTEGER NOT NULL CHECK(duration_seconds >= 0),
 distance_km REAL NOT NULL CHECK(distance_km >= 0), created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX one_open_session ON driving_sessions ((1)) WHERE status IN ('active','paused');
CREATE INDEX sessions_started ON driving_sessions(started_at);
CREATE TABLE traffic_sign_observations (
 id TEXT PRIMARY KEY NOT NULL, session_id TEXT NOT NULL REFERENCES driving_sessions(id) ON DELETE CASCADE,
 sign_code TEXT NOT NULL, sign_name TEXT NOT NULL, category TEXT NOT NULL,
 sign_value REAL, confidence REAL NOT NULL CHECK(confidence BETWEEN 0 AND 1), detected_at TEXT NOT NULL,
 latitude REAL CHECK(latitude BETWEEN -90 AND 90), longitude REAL CHECK(longitude BETWEEN -180 AND 180),
 verification_status TEXT NOT NULL CHECK(verification_status IN ('pending','confirmed','rejected')),
 source TEXT NOT NULL CHECK(source IN ('simulation','edge-ai')), image_reference TEXT, notes TEXT,
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, corrected INTEGER NOT NULL DEFAULT 0,
 CHECK ((latitude IS NULL) = (longitude IS NULL))
);
CREATE INDEX observations_session ON traffic_sign_observations(session_id);
CREATE INDEX observations_detected ON traffic_sign_observations(detected_at);
CREATE INDEX observations_verification ON traffic_sign_observations(verification_status);
CREATE INDEX observations_category ON traffic_sign_observations(category);
CREATE TABLE app_metadata (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
`;

export const migration2 = `
ALTER TABLE traffic_sign_observations ADD COLUMN model_version TEXT;
ALTER TABLE traffic_sign_observations ADD COLUMN model_class_id INTEGER;
ALTER TABLE traffic_sign_observations ADD COLUMN gps_accuracy_meters REAL CHECK(gps_accuracy_meters >= 0);
ALTER TABLE traffic_sign_observations ADD COLUMN gps_timestamp TEXT;
ALTER TABLE traffic_sign_observations ADD COLUMN gps_status TEXT CHECK(gps_status IN ('missing','stale','low-accuracy','ready'));
ALTER TABLE traffic_sign_observations ADD COLUMN bounding_box_x REAL CHECK(bounding_box_x BETWEEN 0 AND 1);
ALTER TABLE traffic_sign_observations ADD COLUMN bounding_box_y REAL CHECK(bounding_box_y BETWEEN 0 AND 1);
ALTER TABLE traffic_sign_observations ADD COLUMN bounding_box_width REAL CHECK(bounding_box_width > 0 AND bounding_box_width <= 1);
ALTER TABLE traffic_sign_observations ADD COLUMN bounding_box_height REAL CHECK(bounding_box_height > 0 AND bounding_box_height <= 1);
ALTER TABLE traffic_sign_observations ADD COLUMN image_source TEXT CHECK(image_source IN ('camera','manual'));
`;

export const migration3 = `
CREATE TABLE sync_jobs (
 kind TEXT NOT NULL CHECK(kind IN ('session','observation','image')),
 entity_id TEXT NOT NULL, session_id TEXT NOT NULL REFERENCES driving_sessions(id) ON DELETE CASCADE,
 revision INTEGER NOT NULL CHECK(revision > 0),
 payload TEXT NOT NULL, photo_reference TEXT,
 status TEXT NOT NULL CHECK(status IN ('pending','syncing','synced','failed')),
 attempts INTEGER NOT NULL DEFAULT 0, next_attempt_at INTEGER NOT NULL DEFAULT 0,
 last_error TEXT, updated_at TEXT NOT NULL, synced_at TEXT,
 PRIMARY KEY(kind,entity_id)
);
CREATE INDEX sync_due ON sync_jobs(status,next_attempt_at);
CREATE INDEX sync_session ON sync_jobs(session_id);
INSERT INTO app_metadata(key,value) VALUES ('installation_id',
 lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||
 '-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6))));
`;
