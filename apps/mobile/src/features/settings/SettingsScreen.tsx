import { useEffect, useState } from 'react';
import { canRollbackModel, installLocalModel, inspectModel, rollbackLocalModel } from '../../services/inference/onnx';
import { confirmCsv } from '../../services/export/shareCsv';
import { photoUri } from '../../services/storage/photos';
import { Alert } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { Switch, Text, TextInput } from 'react-native-paper';
import Constants from 'expo-constants';
import { AppButton, AppCard, ScreenContainer, ScreenHeader, StatusIndicator } from '../../components/ui';
import { useBackendStatus } from '../../hooks/useBackendStatus';
import { colors } from '../../theme';
import { apiUrl, type BackendStatus } from '../../services/api/client';
import { useInventory } from '../demo/InventoryProvider';
import { allObservations, currentSession } from '../demo/model';
const labels: Record<BackendStatus,string>={unconfigured:'Nie skonfigurowano API',checking:'Sprawdzanie…',available:'API dostępne',unavailable:'API niedostępne'};
export default function SettingsScreen(){
  const router=useRouter();
  const {status,readiness,refresh}=useBackendStatus();
  const [model,setModel]=useState<Awaited<ReturnType<typeof inspectModel>>|null>(null);
  const [rollback,setRollback]=useState(false);
  const [importStep,setImportStep]=useState<string|null>(null);
  const [cameraPermission,,getCamera]=useCameraPermissions();
  const [gpsPermission,setGpsPermission]=useState<string>('—');
  const refreshModel=async()=>{setModel(await inspectModel());setRollback(canRollbackModel());};
  const refreshPermissions=async()=>{try{await getCamera();const permission=await Location.getForegroundPermissionsAsync();const enabled=await Location.hasServicesEnabledAsync();setGpsPermission(permission.granted?(enabled?'Zgoda · usługi włączone':'Zgoda · usługi wyłączone'):'Brak zgody');}catch{setGpsPermission('Nie udało się sprawdzić');}};
  useEffect(()=>{void refreshModel();void refreshPermissions();},[]);

  const {state,dispatch,busy,schemaVersion,sync}=useInventory();
  const [tokenInput,setTokenInput]=useState(sync.token);
  const tokenChanged=tokenInput.trim()!==sync.token;
  const observations=allObservations(state.sessions);
  const active=currentSession(state);
  const importModel=async()=>{if(active||importStep)return;setImportStep('Przygotowanie…');try{const manifest=await installLocalModel(setImportStep);Alert.alert('Zainstalowano model',manifest.name+' '+manifest.version+' · zgodność runtime wymaga testu LIVE.');}catch(e){Alert.alert('Nie zainstalowano modelu',e instanceof Error?e.message:'Anulowano wybór lub wystąpił błąd');}finally{setImportStep(null);await refreshModel();}};
  const reset=(empty:boolean)=>Alert.alert(empty?'Wyczyścić dane demo?':'Przywrócić dane demo?','Dane demonstracyjne zostaną zastąpione. Dane rzeczywiste zostaną zachowane.',[{text:'Anuluj',style:'cancel'},{text:'Potwierdź',style:'destructive',onPress:()=>dispatch({type:'reset',empty,now:Date.now()})}]);
  return <ScreenContainer><ScreenHeader title="Ustawienia" subtitle="Konfiguracja i diagnostyka" onBack={()=>router.back()}/>
    <AppCard><Text variant="titleMedium">Backend i synchronizacja</Text>
      <Text>{apiUrl||'Nie skonfigurowano API'}</Text>
      <StatusIndicator label={labels[status]} tone={status==='available'?'success':status==='unavailable'?'warning':'neutral'}/>
      <StatusIndicator label={readiness==='available'?'PostgreSQL i schemat gotowe':readiness==='checking'?'Sprawdzanie gotowości bazy…':readiness==='unconfigured'?'Baza: brak konfiguracji API':'Backend niegotowy do zapisu'} tone={readiness==='available'?'success':readiness==='unavailable'?'warning':'neutral'}/>
      <Text style={{color:colors.muted}}>Gotowość API i PostgreSQL (/ready). Dane pozostają dostępne lokalnie. Wysyłane są tylko zakończone lub anulowane sesje LIVE, lokalizacje i zdjęcia.</Text>
      <TextInput label="Token dostępu (tylko na czas sesji aplikacji)" value={tokenInput} onChangeText={setTokenInput} secureTextEntry autoCapitalize="none" disabled={sync.running}/>
      <AppButton label="Zatwierdź token" secondary disabled={!tokenChanged||sync.running} onPress={()=>sync.setToken(tokenInput.trim())}/>
      <Text>Automatyczna synchronizacja (świadoma zgoda na przesłanie danych)</Text>
      <Switch value={sync.automatic} disabled={!apiUrl||(!sync.automatic&&sync.running)} onValueChange={v=>void sync.toggleAutomatic(v)}/>
      {sync.automatic&&!sync.token&&<Text style={{color:colors.warning}}>Automatyczna wysyłka czeka na zatwierdzony token.</Text>}
      <Text>Oczekujące: {sync.jobs.filter(j=>j.status==='pending'||j.status==='syncing').length} · Nieudane: {sync.jobs.filter(j=>j.status==='failed').length}</Text>
      <Text>Sesje: {sync.jobs.filter(j=>j.kind==='session'&&j.status==='synced').length} · Obserwacje: {sync.jobs.filter(j=>j.kind==='observation'&&j.status==='synced').length}</Text>
      <Text>Oczekujące zdjęcia: {sync.jobs.filter(j=>j.kind==='image'&&j.photo_reference&&j.status!=='synced').length}</Text>
      <Text>Ostatni zapis na serwerze: {sync.last?new Date(sync.last).toLocaleString('pl-PL'):'—'}</Text>
      {sync.running&&<Text>Synchronizacja w toku…</Text>}{sync.error&&<Text style={{color:colors.error}}>{sync.error}</Text>}
      <AppButton label="Sprawdź połączenie" secondary onPress={refresh} disabled={status==='checking'||readiness==='checking'}/>
      <AppButton label="Synchronizuj teraz" disabled={!apiUrl||sync.running||tokenChanged} onPress={()=>void sync.run()}/>
      <AppButton label="Ponów nieudane operacje" secondary disabled={!apiUrl||sync.running||tokenChanged} onPress={()=>void sync.run(undefined,true)}/>
    </AppCard>
    <AppCard><Text variant="titleMedium">Aplikacja</Text><Text style={{color:colors.muted}}>RoadSign Edge Inventory • {Constants.expoConfig?.version??'—'}</Text><StatusIndicator label="Offline First" tone="success"/><Text style={{color:colors.muted}}>DEMO jest symulacją. LIVE korzysta z kamery i GPS. Status modelu sprawdzany podczas konfiguracji LIVE; bez kompatybilnego modelu detekcja jest zablokowana. Dane są zapisane lokalnie.</Text></AppCard>
    <AppCard><Text variant="titleMedium">Model AI</Text><StatusIndicator label={model?.status??'Sprawdzanie modelu…'} tone="warning"/>{model?.manifest&&<><Text>{model.manifest.name} · {model.manifest.version}</Text><Text>ONNX Runtime · {model.manifest.input.width} × {model.manifest.input.height} · klas: {model.manifest.classes.length}</Text><Text>Próg pewności: {Math.round(model.manifest.confidenceThreshold*100)}% · IoU: {model.manifest.iouThreshold}</Text></>}<Text style={{color:colors.muted}}>Inicjalizacja runtime i pomiar inferencji odbywają się podczas sesji LIVE.</Text><Text>Import lokalny: wybierz zweryfikowany manifest, a następnie odpowiadający plik ONNX. Suma SHA-256 i licencja muszą być sprawdzone przez zespół przed importem. Aplikacja sprawdza kontrakt i rozmiar, nie skuteczność modelu.</Text>{importStep&&<Text style={{color:colors.warning}}>{importStep}</Text>}<AppButton label="Zainstaluj model z plików" disabled={!!active||!!importStep} onPress={()=>void importModel()}/>{rollback&&<AppButton secondary label="Przywróć poprzedni model" disabled={!!active||!!importStep} onPress={()=>Alert.alert('Przywrócić poprzedni model?','Najnowsza lokalna instalacja zostanie usunięta.',[{text:'Anuluj',style:'cancel'},{text:'Przywróć',onPress:()=>{try{rollbackLocalModel();void refreshModel();}catch(e){Alert.alert('Nie udało się przywrócić modelu',String(e));}}}])}/>}<AppButton label="Sprawdź model" secondary disabled={!!importStep} onPress={()=>void refreshModel()}/></AppCard>
    <AppCard><Text variant="titleMedium">Uprawnienia urządzenia</Text><Text>Kamera: {cameraPermission==null?'—':cameraPermission.granted?'Zgoda':'Brak zgody'}</Text><Text>GPS: {gpsPermission}</Text><AppButton label="Sprawdź uprawnienia" secondary onPress={()=>void refreshPermissions()}/></AppCard><AppCard><Text variant="titleMedium">Lokalna baza danych</Text><StatusIndicator label="SQLite gotowe" tone="success"/><Text>Wersja schematu: {schemaVersion}</Text><Text>Sesje: {state.sessions.length}</Text><Text>Obserwacje: {observations.length}</Text><Text>Zdjęcia dostępne: {observations.filter(o=>!!photoUri(o.imageReference)).length}</Text></AppCard><AppCard><Text variant="titleMedium">Eksport</Text><Text>CSV UTF-8, separator średnik, daty ISO.</Text><AppButton label="Eksport wszystkich obserwacji" onPress={()=>confirmCsv(observations,state.sessions)}/></AppCard><AppCard><Text variant="titleMedium">Dane demonstracyjne</Text><Text style={{color:colors.muted}}>{active?'Zakończ lub anuluj bieżącą sesję przed resetem.':'Przywróć trzy przykładowe przejazdy lub sprawdź pusty rejestr.'}</Text><AppButton label="Przywróć dane demonstracyjne" onPress={()=>reset(false)} disabled={!!active||busy}/><AppButton label="Wyczyść dane demo" secondary onPress={()=>reset(true)} disabled={!!active||busy}/></AppCard>
  </ScreenContainer>;
}
