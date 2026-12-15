import { useEffect, useState } from 'react';
import { apiUrl, checkHealth, checkReadiness, type BackendStatus } from '../services/api/client';

export function useBackendStatus() {
  const initial:BackendStatus=apiUrl?'checking':'unconfigured';
  const [status,setStatus]=useState<BackendStatus>(initial);
  const [readiness,setReadiness]=useState<BackendStatus>(initial);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setStatus(apiUrl?'checking':'unconfigured');
    setReadiness(apiUrl?'checking':'unconfigured');
    void checkHealth(controller.signal).then(result=>{
      if(!controller.signal.aborted)setStatus(result);
    });
    void checkReadiness(controller.signal).then(result=>{
      if(!controller.signal.aborted)setReadiness(result);
    });
    return ()=>controller.abort();
  },[attempt]);
  return {status,readiness,refresh:()=>setAttempt(n=>n+1)};
}
