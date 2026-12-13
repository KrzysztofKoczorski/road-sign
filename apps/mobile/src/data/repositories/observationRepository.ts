import type { SQLiteDatabase } from 'expo-sqlite';
import type { TrafficSignObservation } from '../../features/demo/model';

type ObservationRow = {
  id:string;session_id:string;sign_code:string;sign_name:string;category:TrafficSignObservation['category'];sign_value:number|null;
  confidence:number;detected_at:string;latitude:number|null;longitude:number|null;verification_status:TrafficSignObservation['verificationStatus'];
  source:TrafficSignObservation['source'];image_reference:string|null;notes:string|null;created_at:string;updated_at:string;corrected:number;
};
export function mapObservation(r: ObservationRow): TrafficSignObservation {
  return {id:r.id,sessionId:r.session_id,signCode:r.sign_code,signName:r.sign_name,category:r.category,value:r.sign_value??undefined,
    confidence:r.confidence,detectedAt:r.detected_at,latitude:r.latitude,longitude:r.longitude,verificationStatus:r.verification_status,
    source:r.source,imageReference:r.image_reference??undefined,notes:r.notes??undefined,createdAt:r.created_at,updatedAt:r.updated_at,corrected:!!r.corrected};
}
export const observationRepository = {
  async all(db: SQLiteDatabase) {
    return (await db.getAllAsync<ObservationRow>('SELECT * FROM traffic_sign_observations ORDER BY detected_at,id')).map(mapObservation);
  },
  async save(db: SQLiteDatabase,o:TrafficSignObservation) {
    await db.runAsync(`INSERT INTO traffic_sign_observations (id,session_id,sign_code,sign_name,category,sign_value,confidence,detected_at,latitude,longitude,verification_status,source,image_reference,notes,created_at,updated_at,corrected)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET sign_code=excluded.sign_code,sign_name=excluded.sign_name,
      category=excluded.category,sign_value=excluded.sign_value,latitude=excluded.latitude,longitude=excluded.longitude,verification_status=excluded.verification_status,
      image_reference=excluded.image_reference,notes=excluded.notes,updated_at=excluded.updated_at,corrected=excluded.corrected`,
      o.id,o.sessionId,o.signCode,o.signName,o.category,o.value??null,o.confidence,o.detectedAt,o.latitude,o.longitude,o.verificationStatus,
      o.source,o.imageReference??null,o.notes??null,o.createdAt,o.updatedAt,o.corrected?1:0);
  }
};
