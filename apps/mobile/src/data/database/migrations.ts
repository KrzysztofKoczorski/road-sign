import type { SQLiteDatabase } from 'expo-sqlite';
import { schema, schemaVersion, migration2 } from './schema';

export async function migrate(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  const current = (await db.getFirstAsync<{user_version: number}>('PRAGMA user_version'))?.user_version ?? 0;
  if (current > schemaVersion) throw new Error('Nieobsługiwana wersja lokalnej bazy.');
  if (current === 0) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(schema);
      await db.execAsync('PRAGMA user_version = 1');
    });
  }
  if(current<2)await db.withTransactionAsync(async()=>{await db.execAsync(migration2);await db.execAsync('PRAGMA user_version = 2');});
}
