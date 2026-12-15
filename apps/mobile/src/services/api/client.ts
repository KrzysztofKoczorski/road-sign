export type BackendStatus = 'unconfigured' | 'checking' | 'available' | 'unavailable';
export const apiUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message: string, public readonly status?: number, public readonly retryAfterMs?: number) {
    super(message);
    this.name = 'ApiError';
  }
}

type ApiRequestOptions = Omit<RequestInit, 'signal'> & { signal?: AbortSignal; timeoutMs?: number };

export async function request(path: `/${string}`, options: ApiRequestOptions = {}): Promise<unknown> {
  if (!apiUrl) throw new ApiError('Nie skonfigurowano adresu API.');
  if (!/^https:\/\//i.test(apiUrl) && !(__DEV__ && /^http:\/\//i.test(apiUrl))) {
    throw new ApiError('Niedozwolony protokół API.');
  }
  const { signal, timeoutMs = 4000, headers, ...init } = options;
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) throw new ApiError('Anulowano żądanie.');
  signal?.addEventListener('abort', abort);
  const timeout = setTimeout(abort, timeoutMs);
  try {
    const requestHeaders = new Headers(headers);
    requestHeaders.set('Accept', 'application/json');
    const response = await fetch(`${apiUrl}${path}`, { ...init, signal: controller.signal, headers: requestHeaders });
    if (!response.ok) {
      const value=response.headers.get('Retry-After');
      const delay=value?(Number.isFinite(Number(value))?Number(value)*1000:Date.parse(value)-Date.now()):undefined;
      throw new ApiError(`Błąd HTTP ${response.status}.`,response.status,delay!==undefined&&Number.isFinite(delay)?Math.max(0,delay):undefined);
    }
    if (response.status === 204) return null;
    return await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(controller.signal.aborted ? 'Przekroczono czas żądania lub anulowano połączenie.' : 'Nie udało się połączyć z API lub odczytać odpowiedzi.');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

export async function checkHealth(signal?: AbortSignal): Promise<BackendStatus> {
  if (!apiUrl) return 'unconfigured';
  try {
    await request('/health', { signal });
    return 'available';
  } catch {
    return 'unavailable';
  }
}

export async function checkReadiness(signal?: AbortSignal): Promise<BackendStatus> {
  if(!apiUrl)return 'unconfigured';
  try {
    const value=await request('/ready',{signal}) as {status?:string;database?:string};
    return value?.status==='ready'&&value.database==='available'?'available':'unavailable';
  }catch{return 'unavailable';}
}

export async function syncRequest(path: `/${string}`, id: string, revision: number, token: string, options: ApiRequestOptions) {
  const headers=new Headers(options.headers);
  if(token)headers.set('Authorization','Bearer '+token);
  const ack=await request(path,{...options,headers}) as {accepted?:boolean;id?:string;revision?:number};
  if(ack?.accepted!==true||ack.id!==id||ack.revision!==revision)throw new ApiError('Nieprawidłowe potwierdzenie synchronizacji.',422);
}
