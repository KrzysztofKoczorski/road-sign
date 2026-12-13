import type { DrivingSession, TrafficSignObservation } from '../../features/demo/model';
const headers=['observation_id','session_id','session_name','sign_code','sign_name','category','sign_value','confidence','detected_at','latitude','longitude','verification_status','source','has_photo','notes','model_version','model_class_id','gps_accuracy_meters','gps_timestamp','gps_status','bbox_x','bbox_y','bbox_width','bbox_height','image_source'];
export function csvCell(value:string|number|null|undefined):string {
  if(value==null)return '';
  let text=String(value);
  if(typeof value==='string' && /^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/.test(text))text="'"+text;
  return '"'+text.replace(/"/g,'""')+'"';
}
export function inventoryCsv(items:TrafficSignObservation[],sessions:DrivingSession[],hasPhoto:(reference?:string)=>boolean){
  const names=new Map(sessions.map(s=>[s.id,s.name]));
  return '\uFEFF'+[headers.join(';'),...items.map(o=>[o.id,o.sessionId,names.get(o.sessionId),o.signCode,o.signName,o.category,o.value,o.confidence,o.detectedAt,o.latitude,o.longitude,o.verificationStatus,o.source,hasPhoto(o.imageReference)?1:0,o.notes,o.modelVersion,o.modelClassId,o.gpsAccuracyMeters,o.gpsTimestamp,o.gpsStatus,o.boundingBox?.x,o.boundingBox?.y,o.boundingBox?.width,o.boundingBox?.height,o.imageSource].map(csvCell).join(';'))].join('\r\n')+'\r\n';
}
