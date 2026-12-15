import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { seedState, type InventoryState } from '../../features/demo/model';
import { sessionRepository } from '../repositories/sessionRepository';
import { observationRepository } from '../repositories/observationRepository';
import { enqueueChanges, getMetadata, setMetadata, recoverJobs } from '../repositories/syncRepository';
import { migrate } from './migrations';

export async function loadInventory(db: SQLiteDatabase): Promise<InventoryState> {
  const sessions = await sessionRepository.all(db);
  const observations = await observationRepository.all(db);
  const byId = new Map(sessions.map(s => [s.id,s]));
  for (const o of observations) byId.get(o.sessionId)?.observations.push(o);
  return {sessions,nextId:1};
}
export async function initializeInventory() {
  const db = await openDatabaseAsync('roadsign.db');
  try {
    await migrate(db);
    await db.withTransactionAsync(async () => {
      const seeded = await db.getFirstAsync<{value:string}>("SELECT value FROM app_metadata WHERE key='seeded'");
      if (!seeded) {
        for (const s of seedState().sessions) {
          await sessionRepository.save(db,s);
          for (const o of s.observations) await observationRepository.save(db,o);
        }
        await db.runAsync("INSERT INTO app_metadata(key,value) VALUES ('seeded','1')");
      }
      await sessionRepository.recover(db);
      await recoverJobs(db);
      if(!await getMetadata(db,'sync_backfilled')) {
        const existing=await loadInventory(db);
        for(const s of existing.sessions) await enqueueChanges(db,s);
        await setMetadata(db,'sync_backfilled','1');
      }
    });
    return {db,state:await loadInventory(db)};
  } catch (e) { await db.closeAsync(); throw e; }
}

// The provider serializes all mutations. A transaction writes only changed rows.
export async function persistInventory(db:SQLiteDatabase,previous:InventoryState,next:InventoryState,reset:boolean) {
  await db.withTransactionAsync(async () => {
    const old = new Map(previous.sessions.map(s=>[s.id,s]));
    const retained = new Set(next.sessions.map(s=>s.id));
    for (const s of previous.sessions) {
      if (!retained.has(s.id) || (reset && next.sessions.find(n=>n.id===s.id)!==s)) {
        await sessionRepository.remove(db,s.id); old.delete(s.id);
      }
    }
    for (const s of next.sessions) {
      const prior=old.get(s.id);
      if (s===prior) continue;
      await sessionRepository.save(db,s);
      const oldObservations=new Map(prior?.observations.map(o=>[o.id,o]));
      for (const o of s.observations) if (oldObservations.get(o.id)!==o) await observationRepository.save(db,o);
      await enqueueChanges(db,s,prior);
    }
  });
}
