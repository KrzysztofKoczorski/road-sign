import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, AppState, View } from 'react-native';
import { ActivityIndicator, Button, Text } from 'react-native-paper';
import type { SQLiteDatabase } from 'expo-sqlite';
import { initializeInventory, persistInventory } from '../../data/database/database';
import { schemaVersion } from '../../data/database/schema';
import { removePhoto } from '../../services/storage/photos';
import { allObservations, currentSession, emptyState, inventoryReducer, type Action, type InventoryState } from './model';
import { useSync, type SyncController } from '../sync/useSync';
import type { DbTask } from '../../data/repositories/syncRepository';
import { colors } from '../../theme';

const InventoryContext = createContext<{state:InventoryState;dispatch:(action:Action,guard?:()=>boolean)=>Promise<boolean>;schemaVersion:number;busy:boolean;sync:SyncController} | null>(null);
export function InventoryProvider({children}: {children: ReactNode}) {
  const [state,setState]=useState<InventoryState>(emptyState);
  const latest=useRef(state);
  const db=useRef<SQLiteDatabase|null>(null);
  const queue=useRef<Promise<unknown>>(Promise.resolve());
  const pending=useRef(0);
  const userPending=useRef(false);
  const usable=useRef(false);
  const [busy,setBusy]=useState(false);
  const [ready,setReady]=useState(false);
  const [error,setError]=useState(false);
  const [syncChange,setSyncChange]=useState(0);
  const [foreground,setForeground]=useState(AppState.currentState==='active');
  const boot=useCallback(async()=>{
    usable.current=false;setError(false);setReady(false);
    try {
      if(db.current) {await db.current.closeAsync();db.current=null;}
      const initialized=await initializeInventory();
      db.current=initialized.db;latest.current=initialized.state;setState(initialized.state);usable.current=true;setReady(true);
    } catch(e) {console.error('SQLite initialization',e);setError(true);}
  },[]);
  useEffect(()=>{void boot();},[boot]);
  const dispatch=useCallback((action:Action,guard?:()=>boolean):Promise<boolean>=>{
    // A user operation may follow an in-flight tick, but duplicate user mutations are blocked.
    const automatic=action.type==='tick'||action.type==='live-distance'||action.type==='live-observation';
    if(!usable.current || (automatic ? userPending.current||(action.type==='tick'?pending.current>0:pending.current>=2) : userPending.current)) return Promise.resolve(false);
    pending.current++;
    if(!automatic){userPending.current=true;setBusy(true);}
    const operation=queue.current.then(async()=>{
      if(!db.current||!usable.current||(guard&&!guard())) return false;
      if(automatic && AppState.currentState!=='active')return false;
      const previous=latest.current;
      const next=inventoryReducer(previous,action);
      if(next===previous)return false;
      try {
        await persistInventory(db.current,previous,next,action.type==='reset');
      } catch(e) {
        console.error('SQLite write',e);
        // Halt simulation and restore the last committed checkpoint before continuing.
        usable.current=false;setReady(false);setError(true);
        Alert.alert('Nie udało się zapisać danych','Ponów inicjalizację. Ostatnie poprawnie zapisane dane zostaną odzyskane.');
        return false;
      }
      latest.current=next;setState(next);
      if(!automatic)setSyncChange(n=>n+1);
      if(action.type==='photo'||action.type==='reset'){
        const retained=new Set(allObservations(next.sessions).map(o=>o.imageReference));
        for(const o of allObservations(previous.sessions)) if(o.imageReference&&!retained.has(o.imageReference)){
          try {removePhoto(o.imageReference);} catch(e){console.warn('Photo cleanup',e);}
        }
      }
      return true;
    }).finally(()=>{pending.current--;if(!automatic){userPending.current=false;setBusy(false);}});
    queue.current=operation.catch(()=>undefined);
    return operation;
  },[]);
  const task:DbTask=useCallback(<T,>(fn:(database:SQLiteDatabase)=>Promise<T>):Promise<T>=>{
    const operation=queue.current.then(()=>{
      if(!db.current||!usable.current)throw new Error('Lokalna baza jest niedostępna.');
      return fn(db.current);
    });
    queue.current=operation.catch(()=>undefined);
    return operation;
  },[]);
  const sync=useSync(task,ready,foreground,syncChange);
  const active=currentSession(state);
  useEffect(()=>{
    const sub=AppState.addEventListener('change',next=>{
      setForeground(next==='active');
      const s=currentSession(latest.current);
      if(next!=='active'&&s?.mode==='live'&&s.status==='active')void dispatch({type:'pause',id:s.id,now:Date.now()});
    });
    setForeground(AppState.currentState==='active');
    return ()=>sub.remove();
  },[dispatch]);
  const running=active?.status==='active';
  const sessionId=active?.id;
  useEffect(()=>{
    if(!ready||!running||!foreground)return;
    const timer=setInterval(()=>{if(AppState.currentState==='active')void dispatch({type:'tick',now:Date.now()});},1000);
    return ()=>clearInterval(timer);
  },[ready,running,foreground,sessionId,dispatch]);
  if(!ready)return <View style={{flex:1,backgroundColor:colors.background,justifyContent:'center',padding:24,gap:16}}>
    {error?<><Text>Nie udało się otworzyć lub zapisać lokalnej bazy danych.</Text><Button mode="contained" onPress={()=>void boot()}>Ponów inicjalizację</Button></>:<><ActivityIndicator/><Text>Inicjalizacja lokalnych danych…</Text></>}
  </View>;
  return <InventoryContext.Provider value={{state,dispatch,schemaVersion,busy,sync}}>{children}</InventoryContext.Provider>;
}
export function useInventory(){
  const context=useContext(InventoryContext);
  if(!context)throw new Error('InventoryProvider is required');
  return context;
}
