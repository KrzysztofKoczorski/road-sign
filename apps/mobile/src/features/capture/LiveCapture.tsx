import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { Text } from 'react-native-paper';
import { AppButton, AppCard, StatusIndicator } from '../../components/ui';
import { useInventory } from '../demo/InventoryProvider';
import { type DrivingSession } from '../demo/model';
import { distanceIncrement, gpsStatus, type GpsFix } from './gps';
import { DetectionCapture } from './DetectionCapture';
import { inspectModel } from '../../services/inference/onnx';

export function LiveReadiness({onReady}:{onReady:(ready:boolean)=>void}){
  const [camera,requestCamera,getCamera]=useCameraPermissions();
  const [location,setLocation]=useState<Location.LocationPermissionResponse|null>(null);
  const [services,setServices]=useState(false);
  const [error,setError]=useState(false);
  const [modelStatus,setModelStatus]=useState('Sprawdzanie modelu');
  const refresh=async()=>{
    try {
      await getCamera();
      setLocation(await Location.getForegroundPermissionsAsync());
      setServices(await Location.hasServicesEnabledAsync());setModelStatus((await inspectModel()).status);setError(false);
    } catch {setError(true);}
  };
  useEffect(()=>{void refresh();const sub=AppState.addEventListener('change',s=>{if(s==='active')void refresh();});return ()=>sub.remove();},[]);
  const ready=!!camera?.granted&&!error;
  useEffect(()=>onReady(ready),[ready,onReady]);
  return <AppCard>
    <Text variant="titleMedium">Gotowość urządzenia</Text>
    <StatusIndicator label={error?'Błąd sprawdzania urządzenia':'Tylna kamera: weryfikacja podczas uruchomienia podglądu'} tone={error?'error':'warning'}/>
    <StatusIndicator label={camera?.granted?'Uprawnienia kamery: gotowe':'Wymagane uprawnienia kamery'} tone={camera?.granted?'success':'warning'}/>
    {!camera?.granted&&<AppButton secondary label="Zezwól na kamerę" onPress={()=>{if(camera?.canAskAgain===false)void Linking.openSettings();else void requestCamera();}}/>}
    <StatusIndicator label={location?.granted&&services?'GPS: gotowe':'GPS: niedostępny lub brak zgody'} tone={location?.granted&&services?'success':'warning'}/>
    <AppButton secondary label="Sprawdź GPS / uprawnienia" onPress={async()=>{try{if(location?.canAskAgain===false&&!location.granted)await Linking.openSettings();else await Location.requestForegroundPermissionsAsync();await refresh();}catch{setError(true);}}}/>
    <StatusIndicator label={'AI: '+modelStatus} tone="warning"/>
    <Text>LIVE pozwala na test kamery i GPS. Detekcja ruszy wyłącznie po poprawnym załadowaniu kompatybilnego modelu. Nie powstaną symulowane obserwacje.</Text>
    <Text>Ustaw telefon przed jazdą. Nie obsługuj go podczas prowadzenia samochodu.</Text>
  </AppCard>;
}

export function LiveCapture({session}:{session:DrivingSession}){
  const focused=useIsFocused();
  const [foreground,setForeground]=useState(AppState.currentState==='active');
  const [camera,requestCamera,getCamera]=useCameraPermissions();
  const [cameraError,setCameraError]=useState<string|null>(null);
  const [cameraReady,setCameraReady]=useState(false);
  const [fix,setFix]=useState<GpsFix|null>(null);
  const [gpsError,setGpsError]=useState<string|null>(null);
  const [now,setNow]=useState(Date.now());
  const {dispatch}=useInventory();
  const previous=useRef<GpsFix|null>(null);
  const distancePending=useRef(false);
  const cameraRef=useRef<CameraView|null>(null);
  const fixRef=useRef<GpsFix|null>(null);
  const running=session.status==='active'&&focused&&foreground;
  useEffect(()=>{const sub=AppState.addEventListener('change',s=>{setForeground(s==='active');if(s==='active')void getCamera();});return ()=>sub.remove();},[getCamera]);
  useEffect(()=>()=>{void dispatch({type:'pause',id:session.id,now:Date.now()});},[session.id,dispatch]);
  useEffect(()=>{if(!focused&&session.status==='active')void dispatch({type:'pause',id:session.id,now:Date.now()});},[focused,session.status,session.id,dispatch]);
  useEffect(()=>{
    previous.current=null;distancePending.current=false;fixRef.current=null;setFix(null);setGpsError(null);setCameraReady(false);
    if(!running)return;
    let cancelled=false;let sub:Location.LocationSubscription|undefined;
    const timer=setInterval(()=>setNow(Date.now()),1000);
    void (async()=>{
      try{
        const permission=await Location.getForegroundPermissionsAsync();
        if(cancelled)return;
        if(!permission.granted||!await Location.hasServicesEnabledAsync()){if(!cancelled)setGpsError('Brak zgody lub wyłączone usługi lokalizacyjne');return;}
        const subscription=await Location.watchPositionAsync({accuracy:Location.Accuracy.High,timeInterval:1000,distanceInterval:0},p=>{
          if(cancelled||AppState.currentState!=='active')return;
          const next:GpsFix={latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy:p.coords.accuracy,timestamp:p.timestamp};
          const time=Date.now();setNow(time);fixRef.current=next;setFix(next);
          if(gpsStatus(next,time)!=='ready'){previous.current=null;return;}
          const delta=distanceIncrement(previous.current,next,time);
          if(delta>0&&!distancePending.current){
            distancePending.current=true;
            const baseline=previous.current;
            void dispatch({type:'live-distance',id:session.id,distance:delta,now:time},()=>!cancelled).then(saved=>{if(saved&&!cancelled&&previous.current===baseline)previous.current=next;}).finally(()=>{if(!cancelled)distancePending.current=false;});
          }else if(!distancePending.current&&(!previous.current||next.timestamp-previous.current.timestamp>10000))previous.current=next;
        });
        if(cancelled)subscription.remove();else sub=subscription;
      }catch{if(!cancelled)setGpsError('Błąd GPS');}
    })();
    return ()=>{cancelled=true;sub?.remove();clearInterval(timer);previous.current=null;};
  },[running,session.id,dispatch]);
  const status=gpsStatus(fix,now);
  return <AppCard>
    <Text variant="titleMedium">Podgląd rzeczywisty</Text>
    {running&&camera?.granted?<View style={styles.preview}><CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" mode="picture" ratio="16:9" onCameraReady={()=>{setCameraReady(true);setCameraError(null);}} onMountError={e=>{setCameraError(e.message);setCameraReady(false);}}/></View>:<Text>{running?'Brak uprawnień kamery':'Kamera zatrzymana'}</Text>}
    {running&&!camera?.granted&&<AppButton secondary label="Zezwól na kamerę" onPress={()=>{if(camera?.canAskAgain===false)void Linking.openSettings();else void requestCamera();}}/>}
    <StatusIndicator label={cameraError??(cameraReady?'Kamera: gotowa':'Kamera: nieaktywna / inicjalizacja')} tone={cameraError?'error':cameraReady?'success':'warning'}/>
    <StatusIndicator label={gpsError??('GPS: '+({missing:'oczekiwanie na pozycję',stale:'pozycja nieaktualna','low-accuracy':'niska dokładność',ready:'gotowy'}[status]))} tone={status==='ready'&&!gpsError?'success':'warning'}/>
    {fix&&<Text>Dokładność: {fix.accuracy===null?'—':Math.round(fix.accuracy)+' m'}</Text>}
    {gpsError&&<AppButton secondary label="Ustawienia systemowe" onPress={()=>void Linking.openSettings()}/>}
    <DetectionCapture camera={cameraRef} enabled={running&&cameraReady} session={session} fix={fixRef}/>
    <Text>GPS opisuje pozycję telefonu, nie położenie fizycznego znaku.</Text>
  </AppCard>;
}
const styles=StyleSheet.create({preview:{height:300,overflow:'hidden',borderRadius:10,backgroundColor:'#0F172A'}});
