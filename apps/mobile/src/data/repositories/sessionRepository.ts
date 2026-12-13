import type { SQLiteDatabase } from 'expo-sqlite';
import type { DrivingSession } from '../../features/demo/model';

type SessionRow = Omit<DrivingSession, 'observations' | 'startedAt' | 'finishedAt' | 'duration' | 'distance' | 'createdAt' | 'updatedAt'> & {
  started_at: string; finished_at: string | null; duration_seconds: number; distance_km: number; created_at: string; updated_at: string;
};
export function mapSession(r: SessionRow): DrivingSession {
  return {id:r.id,name:r.name,mode:r.mode,status:r.status,startedAt:r.started_at,finishedAt:r.finished_at,duration:r.duration_seconds,distance:r.distance_km,createdAt:r.created_at,updatedAt:r.updated_at,observations:[]};
}
export const sessionRepository = {
  async all(db: SQLiteDatabase) {
    return (await db.getAllAsync<SessionRow>('SELECT * FROM driving_sessions ORDER BY started_at DESC')).map(mapSession);
  },
  async save(db: SQLiteDatabase, s: DrivingSession) {
    await db.runAsync(`INSERT INTO driving_sessions (id,name,mode,status,started_at,finished_at,duration_seconds,distance_km,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,status=excluded.status,finished_at=excluded.finished_at,
      duration_seconds=excluded.duration_seconds,distance_km=excluded.distance_km,updated_at=excluded.updated_at`,
      s.id,s.name,s.mode,s.status,s.startedAt,s.finishedAt,s.duration,s.distance,s.createdAt,s.updatedAt);
  },
  async recover(db: SQLiteDatabase) {
    await db.runAsync("UPDATE driving_sessions SET status='paused',updated_at=? WHERE status='active'",new Date().toISOString());
  },
  async remove(db: SQLiteDatabase,id: string) {
    await db.runAsync('DELETE FROM driving_sessions WHERE id=?',id);
  }
};
