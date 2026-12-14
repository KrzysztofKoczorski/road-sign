import { useEffect, useState } from 'react';
import { inspectModel } from '../../services/inference/onnx';
import { confirmCsv } from '../../services/export/shareCsv';
import { photoUri } from '../../services/storage/photos';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Text } from 'react-native-paper';
import Constants from 'expo-constants';
import { AppButton, AppCard, ScreenContainer, ScreenHeader, StatusIndicator } from '../../components/ui';
import { useBackendStatus } from '../../hooks/useBackendStatus';
import { colors } from '../../theme';
import type { BackendStatus } from '../../services/api/client';
import { useInventory } from '../demo/InventoryProvider';
import { allObservations, currentSession } from '../demo/model';
const labels: Record<BackendStatus,string>={unconfigured:'Nie skonfigurowano API',checking:'Sprawdzanie…',available:'API dostępne',unavailable:'API niedostępne'};
export default function SettingsScreen(){
  const router=useRouter();
  const {status,refresh}=useBackendStatus();
  const [model,setModel]=useState<Awaited<ReturnType<typeof inspectModel>>|null>(null);
  useEffect(()=>{let mounted=true;void inspectModel().then(v=>{if(mounted)setModel(v);});return ()=>{mounted=false;};},[]);
  const {state,dispatch,busy,schemaVersion}=useInventory();
  const observations=allObservations(state.sessions);
  const active=currentSession(state);
  const reset=(empty:boolean)=>Alert.alert(empty?'Wyczyścić dane demo?':'Przywrócić dane demo?','Dane demonstracyjne zostaną zastąpione. Dane rzeczywiste zostaną zachowane.',[{text:'Anuluj',style:'cancel'},{text:'Potwierdź',style:'destructive',onPress:()=>dispatch({type:'reset',empty,now:Date.now()})}]);
  return <ScreenContainer><ScreenHeader title="Ustawienia" subtitle="Konfiguracja i diagnostyka" onBack={()=>router.back()}/>
    <AppCard><Text variant="titleMedium">Backend (opcjonalny)</Text><StatusIndicator label={labels[status]} tone={status==='available'?'success':status==='unavailable'?'warning':'neutral'}/><Text style={{color:colors.muted}}>Adres ustawia się przez EXPO_PUBLIC_API_URL. Status dotyczy endpointu /health, a nie synchronizacji danych.</Text><AppButton label="Sprawdź połączenie" secondary onPress={refresh} disabled={status==='checking'}/></AppCard>
    <AppCard><Text variant="titleMedium">Aplikacja</Text><Text style={{color:colors.muted}}>RoadSign Edge Inventory • {Constants.expoConfig?.version??'0.1.0'}</Text><StatusIndicator label="Offline First" tone="success"/><Text style={{color:colors.muted}}>Etap 4 · DEMO jest symulacją. LIVE korzysta z kamery i GPS. Status modelu sprawdzany podczas konfiguracji LIVE; bez kompatybilnego modelu detekcja jest zablokowana. Dane są zapisane lokalnie.</Text></AppCard>
    <AppCard><Text variant="titleMedium">Model AI</Text><StatusIndicator label={model?.status??'Sprawdzanie modelu…'} tone="warning"/>{model?.manifest&&<><Text>{model.manifest.name} · {model.manifest.version}</Text><Text>ONNX Runtime · {model.manifest.input.width} × {model.manifest.input.height} · klas: {model.manifest.classes.length}</Text><Text>Próg pewności: {Math.round(model.manifest.confidenceThreshold*100)}% · IoU: {model.manifest.iouThreshold}</Text></>}<Text style={{color:colors.muted}}>Inicjalizacja runtime i pomiar inferencji odbywają się podczas sesji LIVE.</Text><AppButton label="Sprawdź model" secondary onPress={()=>{void inspectModel().then(setModel);}}/></AppCard>
    <AppCard><Text variant="titleMedium">Lokalna baza danych</Text><StatusIndicator label="SQLite gotowe" tone="success"/><Text>Wersja schematu: {schemaVersion}</Text><Text>Sesje: {state.sessions.length}</Text><Text>Obserwacje: {observations.length}</Text><Text>Zdjęcia dostępne: {observations.filter(o=>!!photoUri(o.imageReference)).length}</Text></AppCard><AppCard><Text variant="titleMedium">Eksport</Text><Text>CSV UTF-8, separator średnik, daty ISO.</Text><AppButton label="Eksport wszystkich obserwacji" onPress={()=>confirmCsv(observations,state.sessions)}/></AppCard><AppCard><Text variant="titleMedium">Dane demonstracyjne</Text><Text style={{color:colors.muted}}>{active?'Zakończ lub anuluj bieżącą sesję przed resetem.':'Przywróć trzy przykładowe przejazdy lub sprawdź pusty rejestr.'}</Text><AppButton label="Przywróć dane demonstracyjne" onPress={()=>reset(false)} disabled={!!active||busy}/><AppButton label="Wyczyść dane demo" secondary onPress={()=>reset(true)} disabled={!!active||busy}/></AppCard>
  </ScreenContainer>;
}
