import type { SQLiteDatabase } from 'expo-sqlite';
import type { DrivingSession, TrafficSignObservation } from '../../features/demo/model';

export type SyncKind = 'session' | 'observation' | 'image';
export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'failed';
export interface SyncJob {
  kind: SyncKind; entity_id: string; session_id: string; revision: number;
  payload: string; photo_reference: string | null; status: SyncStatus;
  attempts: number; next_attempt_at: number; last_error: string | null;
  updated_at: string; synced_at: string | null;
}
export type DbTask = <T>(fn: (db: SQLiteDatabase) => Promise<T>) => Promise<T>;
export const eligible = (s: DrivingSession) => s.mode === 'live' && (s.status === 'completed' || s.status === 'cancelled');

export function sessionPayload(s: DrivingSession) {
  const { observations: _observations, duration, distance, ...rest } = s;
  return { ...rest, durationSeconds: duration, distanceKm: distance };
}
export function observationPayload(o: TrafficSignObservation) {
  const { imageReference, ...rest } = o;
  return { ...rest, corrected: o.corrected ?? false, hasImage: !!imageReference };
}

async function enqueue(db: SQLiteDatabase, kind: SyncKind, id: string, sessionId: string, payload: object, photo?: string) {
  await db.runAsync(`INSERT INTO sync_jobs(kind,entity_id,session_id,revision,payload,photo_reference,status,updated_at)
    VALUES(?,?,?,1,?,?,'pending',?) ON CONFLICT(kind,entity_id) DO UPDATE SET
    revision=sync_jobs.revision+1,payload=excluded.payload,photo_reference=excluded.photo_reference,
    status='pending',attempts=0,next_attempt_at=0,last_error=NULL,updated_at=excluded.updated_at`,
    kind,id,sessionId,JSON.stringify(payload),photo??null,new Date().toISOString());
}
export async function enqueueChanges(db: SQLiteDatabase, s: DrivingSession, prior?: DrivingSession) {
  if (!eligible(s)) return;
  const previous = prior && eligible(prior) ? prior : undefined;
  if (!previous || JSON.stringify(sessionPayload(s)) !== JSON.stringify(sessionPayload(previous))) {
    await enqueue(db,'session',s.id,s.id,sessionPayload(s));
  }
  const old = new Map(previous?.observations.map(o=>[o.id,o]));
  for (const o of s.observations) {
    if (o.source !== 'edge-ai' || old.get(o.id) === o) continue;
    await enqueue(db,'observation',o.id,s.id,observationPayload(o));
    // Image and metadata share the same revision, including explicit deletion.
    await enqueue(db,'image',o.id,s.id,{},o.imageReference);
  }
}
export async function getMetadata(db: SQLiteDatabase,key: string) {
  return (await db.getFirstAsync<{value:string}>('SELECT value FROM app_metadata WHERE key=?',key))?.value;
}
export async function setMetadata(db: SQLiteDatabase,key: string,value: string) {
  await db.runAsync('INSERT INTO app_metadata(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,value);
}
export async function getJobs(db: SQLiteDatabase) {
  return db.getAllAsync<SyncJob>('SELECT * FROM sync_jobs ORDER BY updated_at');
}
export async function recoverJobs(db: SQLiteDatabase) {
  await db.runAsync("UPDATE sync_jobs SET status='pending',next_attempt_at=0 WHERE status='syncing'");
}
export async function claimJob(db: SQLiteDatabase, sessionId?: string) {
  const job = await db.getFirstAsync<SyncJob>(`SELECT j.* FROM sync_jobs j
    WHERE j.status='pending' AND j.next_attempt_at<=? AND (? IS NULL OR j.session_id=?)
    AND (j.kind='session' OR EXISTS (
      SELECT 1 FROM sync_jobs s WHERE s.kind='session' AND s.entity_id=j.session_id AND s.status='synced'))
    AND (j.kind!='image' OR EXISTS (
      SELECT 1 FROM sync_jobs o WHERE o.kind='observation' AND o.entity_id=j.entity_id
      AND o.revision=j.revision AND o.status='synced'))
    ORDER BY CASE j.kind WHEN 'session' THEN 0 WHEN 'observation' THEN 1 ELSE 2 END,j.updated_at LIMIT 1`,
    Date.now(),sessionId??null,sessionId??null);
  if (!job) return null;
  const result=await db.runAsync("UPDATE sync_jobs SET status='syncing' WHERE kind=? AND entity_id=? AND revision=? AND status='pending'",
    job.kind,job.entity_id,job.revision);
  return result.changes===1?job:null;
}
export async function completeJob(db: SQLiteDatabase, job: SyncJob) {
  const now=new Date().toISOString();
  const result=await db.runAsync("UPDATE sync_jobs SET status='synced',last_error=NULL,synced_at=? WHERE kind=? AND entity_id=? AND revision=? AND status='syncing'",
    now,job.kind,job.entity_id,job.revision);
  if(result.changes===1)await setMetadata(db,'last_sync',now);
}
export async function failJob(db: SQLiteDatabase,job: SyncJob,message: string,retryAt?: number) {
  await db.runAsync("UPDATE sync_jobs SET status=?,attempts=attempts+1,next_attempt_at=?,last_error=? WHERE kind=? AND entity_id=? AND revision=? AND status='syncing'",
    retryAt===undefined?'failed':'pending',retryAt??0,message.slice(0,200),job.kind,job.entity_id,job.revision);
}
export async function retryJobs(db: SQLiteDatabase) {
  await db.runAsync("UPDATE sync_jobs SET status='pending',attempts=0,next_attempt_at=0,last_error=NULL WHERE status IN ('failed','pending')");
}

export async function releaseJob(db: SQLiteDatabase,job: SyncJob) {
  await db.runAsync("UPDATE sync_jobs SET status='pending' WHERE kind=? AND entity_id=? AND revision=? AND status='syncing'",
    job.kind,job.entity_id,job.revision);
}
