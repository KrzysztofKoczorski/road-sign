import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Text } from 'react-native-paper';
import Constants from 'expo-constants';
import { AppButton, AppCard, ScreenContainer, ScreenHeader, StatusIndicator } from '../../components/ui';
import { useBackendStatus } from '../../hooks/useBackendStatus';
import { colors } from '../../theme';
import type { BackendStatus } from '../../services/api/client';
import { useInventory } from '../demo/InventoryProvider';
import { currentSession } from '../demo/model';
const labels: Record<BackendStatus,string>={unconfigured:'Nie skonfigurowano API',checking:'Sprawdzanie…',available:'API dostępne',unavailable:'API niedostępne'};
export default function SettingsScreen(){
  const router=useRouter();
  const {status,refresh}=useBackendStatus();
  const {state,dispatch}=useInventory();
  const active=currentSession(state);
  const reset=(empty:boolean)=>Alert.alert(empty?'Wyczyścić dane demo?':'Przywrócić dane demo?','Zmiany sesji i obserwacji w pamięci zostaną zastąpione.',[{text:'Anuluj',style:'cancel'},{text:'Potwierdź',style:'destructive',onPress:()=>dispatch({type:'reset',empty,now:Date.now()})}]);
  return <ScreenContainer><ScreenHeader title="Ustawienia" subtitle="Konfiguracja i diagnostyka" onBack={()=>router.back()}/>
    <AppCard><Text variant="titleMedium">Backend (opcjonalny)</Text><StatusIndicator label={labels[status]} tone={status==='available'?'success':status==='unavailable'?'warning':'neutral'}/><Text style={{color:colors.muted}}>Adres ustawia się przez EXPO_PUBLIC_API_URL. Status dotyczy endpointu /health, a nie synchronizacji danych.</Text><AppButton label="Sprawdź połączenie" secondary onPress={refresh} disabled={status==='checking'}/></AppCard>
    <AppCard><Text variant="titleMedium">Aplikacja</Text><Text style={{color:colors.muted}}>RoadSign Edge Inventory • {Constants.expoConfig?.version??'0.1.0'}</Text><StatusIndicator label="Offline First" tone="success"/><Text style={{color:colors.muted}}>Etap 2 · Tryb demonstracyjny. GPS, pewność i detekcje są symulowane. Kamera i lokalne Edge AI pojawią się w etapie 4. Dane w pamięci aplikacji zostaną utracone przy jej pełnym ponownym uruchomieniu.</Text></AppCard>
    <AppCard><Text variant="titleMedium">Dane demonstracyjne</Text><Text style={{color:colors.muted}}>{active?'Zakończ lub anuluj bieżącą sesję przed resetem.':'Przywróć trzy przykładowe przejazdy lub sprawdź pusty rejestr.'}</Text><AppButton label="Przywróć dane demonstracyjne" onPress={()=>reset(false)} disabled={!!active}/><AppButton label="Wyczyść dane demo" secondary onPress={()=>reset(true)} disabled={!!active}/></AppCard>
  </ScreenContainer>;
}
