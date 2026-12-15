import type { DrivingSession, ObservationSource, SignCategory, TrafficSignObservation, VerificationStatus } from '../demo/model';

export type LocatedObservation = TrafficSignObservation & { latitude: number; longitude: number };
export interface MapFilters { sessionId?: string; source?: ObservationSource; category?: SignCategory; status?: VerificationStatus }
export function hasCoordinates(o: TrafficSignObservation): o is LocatedObservation {
  return typeof o.latitude === 'number' && Number.isFinite(o.latitude) && Math.abs(o.latitude) <= 90
    && typeof o.longitude === 'number' && Number.isFinite(o.longitude) && Math.abs(o.longitude) <= 180;
}
export function filterMapObservations(sessions: DrivingSession[], filters: MapFilters = {}) {
  const matching = sessions.filter(s => !filters.sessionId || s.id === filters.sessionId)
    .flatMap(s => s.observations).filter(o => (!filters.source || o.source === filters.source)
      && (!filters.category || o.category === filters.category) && (!filters.status || o.verificationStatus === filters.status));
  return { points: matching.filter(hasCoordinates).sort((a,b) => b.detectedAt.localeCompare(a.detectedAt)), missing: matching.filter(o => !hasCoordinates(o)).length };
}
// Local equirectangular plot, not a road map or a survey-grade projection.
export function projectPoints(points: LocatedObservation[], width = 320, height = 280, padding = 28) {
  if (!points.length) return [];
  let minLat=90,maxLat=-90,minLon=180,maxLon=-180;
  for (const p of points) { minLat=Math.min(minLat,p.latitude);maxLat=Math.max(maxLat,p.latitude);minLon=Math.min(minLon,p.longitude);maxLon=Math.max(maxLon,p.longitude); }
  const lat=(minLat+maxLat)/2,lon=(minLon+maxLon)/2;
  const cos=Math.max(0.000001,Math.cos(lat*Math.PI/180));
  const scale=Math.min((width-2*padding)/Math.max((maxLon-minLon)*cos,0.0001),(height-2*padding)/Math.max(maxLat-minLat,0.0001));
  // Clamp tiny floating-point errors at the viewport boundary.
  const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
  return points.map(observation=>({observation,x:clamp(width/2+(observation.longitude-lon)*cos*scale,padding,width-padding),y:clamp(height/2-(observation.latitude-lat)*scale,padding,height-padding)}));
}
