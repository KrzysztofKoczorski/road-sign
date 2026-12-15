import { ApiError, apiUrl, request, syncRequest } from '../api/client';
import { photoFile } from '../storage/photos';
import { claimJob, completeJob, failJob, releaseJob, getMetadata, setMetadata, type DbTask, type SyncJob } from '../../data/repositories/syncRepository';

const delays=[5000,15000,30000,60000,120000,300000];
export function retryDelay(error: unknown, attempts: number): number | undefined {
  if(!(error instanceof ApiError))return undefined;
  const status=error.status;
  if(status!==undefined&&status!==408&&status!==429&&status<500)return undefined;
  return Math.max(delays[Math.min(attempts,delays.length-1)]!,error.retryAfterMs??0);
}
export async function bindTarget(task: DbTask) {
  if(!apiUrl)throw new Error('Nie skonfigurowano adresu backendu.');
  return task(async db=>{
    const target=await getMetadata(db,'sync_target');
    if(target&&target!==apiUrl)throw new Error('Zmieniono adres backendu. Użyj pierwotnego adresu; migracja między serwerami nie jest obsługiwana.');
    if(!target)await setMetadata(db,'sync_target',apiUrl);
    const id=await getMetadata(db,'installation_id');
    if(!id)throw new Error('Brak identyfikatora instalacji.');
    return id;
  });
}
async function send(job: SyncJob,installation: string,token: string) {
  const root=`/api/v1/installations/${encodeURIComponent(installation)}`;
  const path=`${root}/${job.kind==='session'?'sessions':'observations'}/${encodeURIComponent(job.entity_id)}` as `/${string}`;
  if(job.kind!=='image'){
    await syncRequest(path,job.entity_id,job.revision,token,{method:'PUT',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...JSON.parse(job.payload),revision:job.revision}),timeoutMs:10000});
    return;
  }
  const imagePath=`${path}/image?revision=${job.revision}` as `/${string}`;
  if(!job.photo_reference){
    await syncRequest(imagePath,job.entity_id,job.revision,token,{method:'DELETE',timeoutMs:10000});
    return;
  }
  const file=photoFile(job.photo_reference);
  if(!file.exists||!file.size||file.size>15*1024*1024)throw new Error('Brak lokalnego zdjęcia lub nieprawidłowy rozmiar.');
  const extension=job.photo_reference.split('.').at(-1);
  const mime=extension==='jpg'?'image/jpeg':extension==='png'?'image/png':'image/webp';
  const form=new FormData();
  form.append('image',{uri:file.uri,name:job.photo_reference,type:mime} as unknown as Blob);
  await syncRequest(imagePath,job.entity_id,job.revision,token,{method:'PUT',body:form,timeoutMs:60000});
}
export async function synchronize(task: DbTask,token: string,sessionId?:string,keepGoing:()=>boolean=()=>true,onProgress:()=>Promise<void>=async()=>{}) {
  const installation=await bindTarget(task);
  const ready=await request('/ready') as {status?:string;database?:string};
  if(ready?.status!=='ready'||ready.database!=='available')throw new Error('Backend nie jest gotowy do zapisu.');
  while(keepGoing()){
    const job=await task(db=>claimJob(db,sessionId));
    if(!job)break;
    try{
      await onProgress();
      if(!keepGoing()){await task(db=>releaseJob(db,job));break;}
      await send(job,installation,token);
      await task(db=>completeJob(db,job));
    }catch(error){
      const delay=retryDelay(error,job.attempts);
      await task(db=>failJob(db,job,error instanceof Error?error.message:'Błąd synchronizacji',delay===undefined?undefined:Date.now()+delay));
      // Network and authorization failures affect the entire pass.
      if(error instanceof ApiError&&(delay!==undefined||error.status===401||error.status===403))throw error;
    }
    await onProgress();
  }
}
