import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, apiUrl } from '../../services/api/client';
import { bindTarget, synchronize } from '../../services/sync/engine';
import { getJobs, getMetadata, retryJobs, setMetadata, type DbTask, type SyncJob } from '../../data/repositories/syncRepository';

export function useSync(task: DbTask,ready:boolean,foreground:boolean,change:number) {
  const [jobs,setJobs]=useState<SyncJob[]>([]);
  const jobsRef=useRef<SyncJob[]>([]);
  const nextPass=useRef(0);
  const blockedToken=useRef<string|undefined>(undefined);
  const [last,setLast]=useState<string>();
  const [automatic,setAutomatic]=useState(false);
  const [token,setToken]=useState('');
  useEffect(()=>{nextPass.current=0;blockedToken.current=undefined;},[token]);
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
    jobsRef.current=value.jobs;setJobs(value.jobs);setLast(value.last);setAutomatic(value.automatic);
  },[task,ready]);
  const run=useCallback(async(sessionId?:string,retry=false,auto=false)=>{
    if(!ready||lock.current||!foregroundRef.current||(auto&&(!token.trim()||blockedToken.current===token.trim()||Date.now()<nextPass.current)))return;
    lock.current=true;setRunning(true);setError(undefined);
    try{
      if(retry)await task(db=>retryJobs(db));
      nextPass.current=0;
      await synchronize(task,token.trim(),sessionId,()=>foregroundRef.current&&(!auto||autoRef.current),refresh);
    }catch(e){
      nextPass.current=Date.now()+30000;
      if(e instanceof ApiError&&(e.status===401||e.status===403))blockedToken.current=token.trim();
      setError(e instanceof Error?e.message:'Błąd synchronizacji');
    }
    finally{
      try{await refresh();}catch(e){setError(e instanceof Error?e.message:'Błąd lokalnej kolejki');}
      lock.current=false;setRunning(false);
    }
  },[ready,task,token,refresh]);
  const toggleAutomatic=useCallback(async(enabled:boolean)=>{
    if(enabled&&lock.current)return;
    try{
      if(enabled)await bindTarget(task);
      await task(db=>setMetadata(db,'auto_sync',enabled?'1':'0'));
      autoRef.current=enabled;setAutomatic(enabled);setError(undefined);
    }catch(e){setError(e instanceof Error?e.message:'Błąd konfiguracji');}
  },[task]);
  useEffect(()=>{void refresh().catch(e=>setError(String(e)));},[refresh,change]);
  const hasDue=useCallback(()=>jobsRef.current.some(j=>j.status==='pending'&&j.next_attempt_at<=Date.now()&&
    (j.kind==='session'||jobsRef.current.some(s=>s.kind==='session'&&s.entity_id===j.session_id&&s.status==='synced'))&&
    (j.kind!=='image'||jobsRef.current.some(o=>o.kind==='observation'&&o.entity_id===j.entity_id&&o.revision===j.revision&&o.status==='synced'))),[]);
  // One bounded foreground poll, only when there is eligible work; never sends DEMO.
  useEffect(()=>{
    if(!ready||!foreground||!automatic||!apiUrl)return;
    const attempt=()=>{if(hasDue())void run(undefined,false,true);};
    attempt();
    const timer=setInterval(attempt,15000);
    return ()=>clearInterval(timer);
  },[ready,foreground,automatic,hasDue,run,change]);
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
