import { useCallback, useEffect, useRef, useState } from 'react';
import { apiUrl } from '../../services/api/client';
import { bindTarget, synchronize } from '../../services/sync/engine';
import { getJobs, getMetadata, retryJobs, setMetadata, type DbTask, type SyncJob } from '../../data/repositories/syncRepository';

export function useSync(task: DbTask,ready:boolean,foreground:boolean,change:number) {
  const [jobs,setJobs]=useState<SyncJob[]>([]);
  const [last,setLast]=useState<string>();
  const [automatic,setAutomatic]=useState(false);
  const [token,setToken]=useState('');
  const [running,setRunning]=useState(false);
  const [error,setError]=useState<string>();
  const lock=useRef(false);
  const foregroundRef=useRef(foreground);
  foregroundRef.current=foreground;
  const autoRef=useRef(automatic);
  autoRef.current=automatic;
  const refresh=useCallback(async()=>{
    if(!ready)return;
    const value=await task(async db=>({jobs:await getJobs(db),last:await getMetadata(db,'last_sync'),
      automatic:!!apiUrl&&await getMetadata(db,'sync_target')===apiUrl&&await getMetadata(db,'auto_sync')==='1'}));
    setJobs(value.jobs);setLast(value.last);setAutomatic(value.automatic);
  },[task,ready]);
  const run=useCallback(async(sessionId?:string,retry=false,auto=false)=>{
    if(!ready||lock.current||!foregroundRef.current)return;
    lock.current=true;setRunning(true);setError(undefined);
    try{
      if(retry)await task(db=>retryJobs(db));
      await synchronize(task,token.trim(),sessionId,()=>foregroundRef.current&&(!auto||autoRef.current));
    }catch(e){setError(e instanceof Error?e.message:'Błąd synchronizacji');}
    finally{
      try{await refresh();}catch(e){setError(e instanceof Error?e.message:'Błąd lokalnej kolejki');}
      lock.current=false;setRunning(false);
    }
  },[ready,task,token,refresh]);
  const toggleAutomatic=useCallback(async(enabled:boolean)=>{
    if(lock.current)return;
    try{
      if(enabled)await bindTarget(task);
      await task(db=>setMetadata(db,'auto_sync',enabled?'1':'0'));
      autoRef.current=enabled;setAutomatic(enabled);setError(undefined);
    }catch(e){setError(e instanceof Error?e.message:'Błąd konfiguracji');}
  },[task]);
  useEffect(()=>{void refresh().catch(e=>setError(String(e)));},[refresh,change]);
  const hasDue=useCallback(()=>jobs.some(j=>j.status==='pending'&&j.next_attempt_at<=Date.now()&&
    (j.kind==='session'||jobs.some(s=>s.kind==='session'&&s.entity_id===j.session_id&&s.status==='synced'))&&
    (j.kind!=='image'||jobs.some(o=>o.kind==='observation'&&o.entity_id===j.entity_id&&o.revision===j.revision&&o.status==='synced'))),[jobs]);
  // One bounded foreground poll, only when there is eligible work; never sends DEMO.
  useEffect(()=>{
    if(!ready||!foreground||!automatic||!apiUrl)return;
    const attempt=()=>{if(hasDue())void run(undefined,false,true);};
    attempt();
    const timer=setInterval(attempt,15000);
    return ()=>clearInterval(timer);
  },[ready,foreground,automatic,hasDue,run]);
  return {jobs,last,automatic,toggleAutomatic,token,setToken,running,error,run,refresh};
}
export type SyncController=ReturnType<typeof useSync>;
export function syncLabel(jobs:SyncJob[]) {
  if(!jobs.length)return 'Lokalna';
  if(jobs.every(j=>j.status==='synced'))return 'Zsynchronizowana';
  if(jobs.some(j=>j.status==='syncing'))return 'Synchronizacja w toku';
  if(jobs.some(j=>j.status==='failed'))return 'Błąd synchronizacji';
  if(jobs.some(j=>j.status==='synced'))return 'Częściowo zsynchronizowana';
  return 'Oczekuje na synchronizację';
}
