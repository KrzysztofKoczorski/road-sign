export type SessionStatus = 'active' | 'paused' | 'completed' | 'cancelled';
export type VerificationStatus = 'pending' | 'confirmed' | 'rejected';
export type ObservationSource = 'simulation' | 'edge-ai';
export type SessionMode = 'demo' | 'live';
export type SignCategory = 'warning' | 'prohibition' | 'mandatory' | 'information';
export interface SignDefinition { code: string; name: string; category: SignCategory; value?: number }
export interface BoundingBox { x:number; y:number; width:number; height:number }
export interface TrafficSignObservation {
  id: string; sessionId: string; signCode: string; signName: string; category: SignCategory;
  confidence: number; detectedAt: string; latitude: number | null; longitude: number | null;
  verificationStatus: VerificationStatus; source: ObservationSource; imageReference?: string; value?: number; notes?: string; createdAt: string; updatedAt: string; corrected?: boolean;
  modelVersion?:string; modelClassId?:number; gpsAccuracyMeters?:number; gpsTimestamp?:string; gpsStatus?:'missing'|'stale'|'low-accuracy'|'ready'; boundingBox?:BoundingBox; imageSource?:'camera'|'manual';
}
export interface DrivingSession {
  id: string; name: string; mode: SessionMode; status: SessionStatus;
  startedAt: string; finishedAt: string | null; duration: number; distance: number;
  observations: TrafficSignObservation[]; createdAt: string; updatedAt: string;
}
export interface InventoryState { sessions: DrivingSession[]; nextId: number }
export const signs: readonly SignDefinition[] = [
  { code: 'A-7', name: 'Ustąp pierwszeństwa', category: 'warning' },
  { code: 'B-20', name: 'STOP', category: 'prohibition' },
  { code: 'B-33', name: 'Ograniczenie prędkości do 50 km/h', category: 'prohibition', value: 50 },
  { code: 'D-6', name: 'Przejście dla pieszych', category: 'information' },
  { code: 'D-1', name: 'Droga z pierwszeństwem', category: 'information' },
  { code: 'C-2', name: 'Nakaz jazdy w prawo za znakiem', category: 'mandatory' },
  { code: 'A-17', name: 'Dzieci', category: 'warning' },
];
export const categories: Record<SignCategory, string> = { warning: 'Ostrzegawcze', prohibition: 'Zakazu', mandatory: 'Nakazu', information: 'Informacyjne' };
export const verificationLabels: Record<VerificationStatus, string> = { pending: 'Do weryfikacji', confirmed: 'Potwierdzony', rejected: 'Odrzucony' };
export const sessionLabels: Record<SessionStatus, string> = { active: 'Aktywny', paused: 'Wstrzymany', completed: 'Zakończony', cancelled: 'Anulowany' };
export const emptyState = (): InventoryState => ({ sessions: [], nextId: 1 });
export const currentSession = (state: InventoryState) => state.sessions.find(s => s.status === 'active' || s.status === 'paused');
export const allObservations = (sessions: DrivingSession[]) => sessions.flatMap(s => s.observations);
export const newestSessions = (sessions: DrivingSession[]) => [...sessions].sort((a,b) => b.startedAt.localeCompare(a.startedAt));
export const formatDate = (date: string) => new Date(date).toLocaleString('pl-PL');
export function formatDuration(seconds: number) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
}
export const formatDistance = (km: number) => km.toFixed(2) + ' km';
function observation(sessionId: string, index: number, now: number): TrafficSignObservation {
  const sign = signs[index % signs.length]!;
  return { id: sessionId + '-obs-' + index, sessionId, signCode: sign.code, signName: sign.name,
    category: sign.category, value: sign.value, confidence: (89 + (index * 7) % 11) / 100,
    detectedAt: new Date(now).toISOString(), createdAt: new Date(now).toISOString(), updatedAt: new Date(now).toISOString(), latitude: 54.352 + index * 0.0006,
    longitude: 18.646 + index * 0.0008, verificationStatus: 'pending', source: 'simulation' };
}
export function seedState(now = Date.now()): InventoryState {
  const sessions: DrivingSession[] = [1,2,3].map((n) => {
    const start = now - n * 86400000;
    return { id: 'seed-' + n, name: ['Gdańsk – Śródmieście','Gdańsk – Wrzeszcz','Gdańsk – Oliwa'][n-1]!,
      mode: 'demo', status: 'completed', startedAt: new Date(start).toISOString(),
      finishedAt: new Date(start + 300000).toISOString(), createdAt: new Date(start).toISOString(), updatedAt: new Date(start + 300000).toISOString(), duration: 300, distance: 3.75,
      observations: Array.from({length: 8}, (_,i) => ({...observation('seed-' + n,i,start + (i+1)*5000),
        verificationStatus: i % 4 === 0 ? 'rejected' : i % 3 === 0 ? 'confirmed' : 'pending'})) };
  });
  return { sessions, nextId: 1 };
}
export type ObservationEdit = Pick<TrafficSignObservation, 'signCode' | 'signName' | 'category' | 'value' | 'latitude' | 'longitude' | 'notes' | 'verificationStatus'>;
export const isDemoSession = (s: DrivingSession) => s.mode === 'demo' && s.observations.every(o => o.source === 'simulation');
export type Action =
  | { type: 'start'; name: string; now: number; mode?: SessionMode }
  | { type: 'live-distance'; id: string; distance: number; now: number }
  | { type: 'live-observation'; id: string; observation: TrafficSignObservation; now: number }
  | { type: 'tick'; now: number }
  | { type: 'pause' | 'resume' | 'finish' | 'cancel'; id: string; now: number }
  | { type: 'verify'; id: string; status: VerificationStatus }
  | { type: 'edit'; id: string; changes: ObservationEdit }
  | { type: 'photo'; id: string; reference?: string }
  | { type: 'reset'; empty: boolean; now: number };
export function inventoryReducer(state: InventoryState, action: Action): InventoryState {
  const active = currentSession(state);
  if (action.type === 'start') {
    if (active) return state;
    const mode=action.mode??'demo';
    let nextId=state.nextId;
    while(state.sessions.some(s=>s.id===mode+'-'+action.now+'-'+nextId))nextId++;
    const session: DrivingSession = { id: mode+'-'+action.now+'-'+nextId,
      name: action.name.trim() || 'Przejazd ' + formatDate(new Date(action.now).toISOString()),
      mode, status: 'active', startedAt: new Date(action.now).toISOString(), finishedAt: null,
      duration: 0, distance: 0, observations: [], createdAt: new Date(action.now).toISOString(), updatedAt: new Date(action.now).toISOString() };
    return { sessions: [session, ...state.sessions], nextId: nextId + 1 };
  }
  if (action.type === 'reset') {
    if (active) return state;
    const retained = state.sessions.filter(s => !isDemoSession(s));
    const seeds = action.empty ? [] : seedState(action.now).sessions.filter(s => !retained.some(r => r.id === s.id));
    return {...state, sessions: [...retained, ...seeds]};
  }
  if ((action.type === 'verify' || action.type === 'edit' || action.type === 'photo') && !state.sessions.some(s=>s.observations.some(o=>o.id===action.id))) return state;
  if (action.type === 'verify' || action.type === 'edit' || action.type === 'photo') return { ...state, sessions: state.sessions.map(s => s.observations.some(o => o.id === action.id)
    ? {...s, observations: s.observations.map(o => o.id === action.id ? {...o, ...(action.type === 'verify' ? {verificationStatus: action.status} : action.type === 'photo' ? {imageReference: action.reference,imageSource:action.reference?'manual' as const:undefined} : {...action.changes, corrected: o.corrected || o.signCode !== action.changes.signCode || o.value !== action.changes.value}), updatedAt: new Date().toISOString()} : o)} : s) };
  if (!active) return state;
  let updated: DrivingSession;
  if (action.type === 'tick') {
    if (active.status !== 'active') return state;
    const duration = active.duration + 1;
    if(active.mode==='live') return {...state,sessions:state.sessions.map(s=>s.id===active.id?{...s,duration,updatedAt:new Date(action.now).toISOString()}:s)};
    const observations = duration % 5 === 0 ? [...active.observations, observation(active.id, active.observations.length, action.now)] : active.observations;
    updated = {...active, duration, distance: duration * 0.0125, observations};
  } else {
    if (action.id !== active.id) return state;
    if(action.type==='live-observation') {
      const o=action.observation,b=o.boundingBox;
      if(active.mode!=='live'||active.status!=='active'||o.sessionId!==active.id||o.source!=='edge-ai'||o.verificationStatus!=='pending'||!o.modelVersion||!Number.isInteger(o.modelClassId)||!Number.isFinite(o.confidence)||o.confidence<0||o.confidence>1||!b||![b.x,b.y,b.width,b.height].every(Number.isFinite)||b.x<0||b.y<0||b.width<=0||b.height<=0||b.x+b.width>1.000001||b.y+b.height>1.000001||((o.latitude===null)!==(o.longitude===null))||(o.latitude!==null&&(!Number.isFinite(o.latitude)||Math.abs(o.latitude)>90))||(o.longitude!==null&&(!Number.isFinite(o.longitude)||Math.abs(o.longitude)>180))||state.sessions.some(s=>s.observations.some(x=>x.id===o.id)))return state;
      updated={...active,observations:[...active.observations,o]};
    }
    else if(action.type==='live-distance') {
      if(active.mode!=='live'||active.status!=='active'||!Number.isFinite(action.distance)||action.distance<=0||action.distance>1)return state;
      updated={...active,distance:active.distance+action.distance};
    }
    else if (action.type === 'pause' && active.status === 'active') updated = {...active, status:'paused'};
    else if (action.type === 'resume' && active.status === 'paused') updated = {...active, status:'active'};
    else if (action.type === 'finish' || action.type === 'cancel') updated = {...active, status: action.type === 'finish' ? 'completed' : 'cancelled', finishedAt: new Date(action.now).toISOString()};
    else return state;
  }
  return {...state, sessions: state.sessions.map(s => s.id === active.id ? {...updated, updatedAt: new Date(action.now).toISOString()} : s)};
}
export function statistics(sessions: DrivingSession[]) {
  const observations = allObservations(sessions);
  const completed = sessions.filter(s => s.status === 'completed');
  return { completed: completed.length, count: observations.length,
    pending: observations.filter(o => o.verificationStatus === 'pending').length,
    distance: completed.reduce((sum,s) => sum + s.distance, 0),
    average: observations.length ? observations.reduce((sum,o) => sum+o.confidence,0)/observations.length : null,
    byCategory: (Object.keys(categories) as SignCategory[]).map(category => ({category, count: observations.filter(o => o.category === category).length})) };
}
const normalize = (value: string) => value.toLocaleLowerCase('pl-PL').trim();
export function filterObservations(items: TrafficSignObservation[], query: string, category?: SignCategory, status?: VerificationStatus) {
  const q = normalize(query);
  return items.filter(o => (!category || o.category === category) && (!status || o.verificationStatus === status)
    && normalize(o.signCode + ' ' + o.signName).includes(q)).sort((a,b) => b.detectedAt.localeCompare(a.detectedAt));
}
export function filterSessions(items: DrivingSession[], query: string, status?: SessionStatus) {
  return newestSessions(items.filter(s => (!status || s.status === status) && normalize(s.name).includes(normalize(query))));
}
