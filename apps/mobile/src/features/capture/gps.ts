export interface GpsFix { latitude:number; longitude:number; accuracy:number|null; timestamp:number }
export type GpsStatus='missing'|'stale'|'low-accuracy'|'ready';
export function gpsStatus(fix:GpsFix|null, now:number):GpsStatus {
  if(!fix||!Number.isFinite(fix.latitude)||Math.abs(fix.latitude)>90||!Number.isFinite(fix.longitude)||Math.abs(fix.longitude)>180||!Number.isFinite(fix.timestamp))return 'missing';
  if(now-fix.timestamp>10000||fix.timestamp>now+1000)return 'stale';
  if(fix.accuracy===null||!Number.isFinite(fix.accuracy)||fix.accuracy<0||fix.accuracy>30)return 'low-accuracy';
  return 'ready';
}
export function haversine(a:GpsFix,b:GpsFix){
  const rad=Math.PI/180, p=(b.latitude-a.latitude)*rad,q=(b.longitude-a.longitude)*rad;
  const h=Math.sin(p/2)**2+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin(q/2)**2;
  return 6371*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
}
export function distanceIncrement(a:GpsFix|null,b:GpsFix,now:number){
  if(!a||gpsStatus(a,a.timestamp)!=='ready'||gpsStatus(b,now)!=='ready')return 0;
  const dt=(b.timestamp-a.timestamp)/1000;
  if(dt<=0||dt>15)return 0;
  const km=haversine(a,b);
  return km*1000<Math.max(3,((a.accuracy??0)+(b.accuracy??0))/2)||km*1000/dt>65?0:km;
}
