import { syncLabel } from '../sync/useSync';
import { ObservationEditor } from './ObservationEditor';
import { confirmCsv } from '../../services/export/shareCsv';
import { photoUri, pickPhoto, removePhoto } from '../../services/storage/photos';
import { useState } from 'react';
import { Alert, FlatList, Image, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Searchbar, Text } from 'react-native-paper';
import { ScanLine, MapPin } from 'lucide-react-native';
import { AppButton, AppCard, Badge, EmptyState, ScreenContainer, ScreenHeader } from '../../components/ui';
import { colors } from '../../theme';
import { useInventory } from '../demo/InventoryProvider';
import { SignGraphic } from '../demo/SignGraphic';
import { FilterChips, ObservationRow, VerificationIndicator } from '../demo/InventoryUI';
import { allObservations, categories, filterObservations, formatDate, verificationLabels, type SignCategory, type VerificationStatus } from '../demo/model';
export function InventoryScreen() {
  const router=useRouter();
  const {state}=useInventory();
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState<SignCategory>();
  const [status,setStatus]=useState<VerificationStatus>();
  const [source,setSource]=useState<'simulation'|'edge-ai'>();
  const items=filterObservations(allObservations(state.sessions).filter(o=>!source||o.source===source),query,category,status);
  return <SafeAreaView style={styles.screen} edges={['top','left','right']}><FlatList
    data={items} keyExtractor={o=>o.id} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}
    ListHeaderComponent={<View style={styles.header}><ScreenHeader title="Rejestr znaków" subtitle="Lokalne obserwacje · offline"/>
      <Searchbar placeholder="Kod lub nazwa znaku" value={query} onChangeText={setQuery}/>
      <Text variant="labelMedium" style={styles.muted}>Źródło</Text><FilterChips<'simulation'|'edge-ai'> options={[{value:'simulation',label:'DEMO'},{value:'edge-ai',label:'LIVE'}]} value={source} onChange={setSource}/>
      <Text variant="labelMedium" style={styles.muted}>Kategoria</Text><FilterChips options={(Object.keys(categories) as SignCategory[]).map(value=>({value,label:categories[value]}))} value={category} onChange={setCategory}/>
      <Text variant="labelMedium" style={styles.muted}>Weryfikacja</Text><FilterChips options={(Object.keys(verificationLabels) as VerificationStatus[]).map(value=>({value,label:verificationLabels[value]}))} value={status} onChange={setStatus}/>
      <View style={styles.row}><Text>Wyniki: {items.length}</Text><AppButton label="Wyczyść filtry" secondary onPress={()=>{setQuery('');setCategory(undefined);setStatus(undefined);setSource(undefined);}}/></View><AppButton label="Eksport wyników CSV" onPress={()=>confirmCsv(items,state.sessions)}/><AppButton secondary label="Eksport wszystkich CSV" onPress={()=>confirmCsv(allObservations(state.sessions),state.sessions)}/></View>}
    renderItem={({item})=><AppCard><ObservationRow observation={item} onPress={()=>router.push({pathname:'/sign-details',params:{id:item.id}})}/></AppCard>}
    ListEmptyComponent={<EmptyState title="Brak obserwacji" description="Rozpocznij demonstrację lub wyczyść filtry." icon={<ScanLine color={colors.muted} size={32}/>}/>}
  /></SafeAreaView>;
}
export function SignDetailsScreen() {
  const router=useRouter();
  const {id}=useLocalSearchParams<{id?:string}>();
  const {state,dispatch,busy,sync}=useInventory();
  const [editing,setEditing]=useState(false);
  const [photoBusy,setPhotoBusy]=useState(false);
  const [imageError,setImageError]=useState(false);
  const o=allObservations(state.sessions).find(x=>x.id===id);
  const session=state.sessions.find(s=>s.id===o?.sessionId);
  const uri=photoUri(o?.imageReference);
  async function changePhoto(){
    if(!o||photoBusy)return;
    setPhotoBusy(true);let ref:string|undefined;
    try{
      ref=await pickPhoto();
      if(ref){
        if(!await dispatch({type:'photo',id:o.id,reference:ref})){removePhoto(ref);ref=undefined;Alert.alert('Nie zapisano zdjęcia','Spróbuj ponownie.');}
        setImageError(false);
      }
    }catch(e){if(ref){try{removePhoto(ref);}catch{}}Alert.alert('Błąd zdjęcia',String(e));}
    finally{setPhotoBusy(false);}
  }
  return <ScreenContainer><ScreenHeader title="Szczegóły znaku" subtitle="Karta obserwacji" onBack={()=>router.back()}/>
    {o?<><AppCard><Badge label={o.source==='simulation'?'DEMO · SYMULACJA':'EDGE AI'}/><View style={{alignItems:'center',padding:12}}><SignGraphic code={o.signCode} value={o.value} size={120}/></View><Text variant="headlineSmall">{o.signCode} · {o.signName}</Text><Text style={styles.muted}>{categories[o.category]}</Text><VerificationIndicator observation={o}/>
      <Text>{o.corrected?'Pewność pierwotnej detekcji (korekta ręczna)':o.source==='simulation'?'Symulowana pewność':'Pewność detekcji'}: {Math.round(o.confidence*100)}%</Text><Text>Wykryto: {formatDate(o.detectedAt)}</Text><Text>Źródło: {o.source==='simulation'?'Symulacja':'Edge AI'}</Text>{o.modelVersion&&<Text>Model: {o.modelVersion} · klasa {o.modelClassId??'—'}</Text>}</AppCard>
      <AppCard><MapPin size={24} color={colors.primaryLight}/><Text variant="titleMedium">{o.source==='simulation'?'Lokalizacja demonstracyjna':'Lokalizacja detekcji'}</Text><Text>Szerokość: {o.latitude?.toFixed(6)??'—'}</Text><Text>Długość: {o.longitude?.toFixed(6)??'—'}</Text>{o.source==='simulation'?<Text style={styles.muted}>Współrzędne przykładowe lub skorygowane ręcznie, nie pochodzą z GPS telefonu.</Text>:<><Text>Status GPS w chwili detekcji: {o.gpsStatus??'—'}</Text><Text>Dokładność: {o.gpsAccuracyMeters==null?'—':Math.round(o.gpsAccuracyMeters)+' m'}</Text><Text style={styles.muted}>Pozycja urządzenia w momencie detekcji lub ręczna korekta; nie jest to pozycja fizycznego znaku.</Text></>}</AppCard>
      {session&&<AppCard><Text variant="titleMedium">Powiązany przejazd</Text><Text>{session.name}</Text><AppButton label="Szczegóły przejazdu" secondary onPress={()=>router.push({pathname:'/session-details',params:{id:session.id}})}/></AppCard>}
      <AppCard><Text variant="titleMedium">Synchronizacja</Text><Text>SQLite: zapisano lokalnie</Text>{(['observation','image'] as const).map(kind=>{
        const job=sync.jobs.find(j=>j.kind===kind&&j.entity_id===o.id);
        return <View key={kind}><Text>{kind==='image'?'Zdjęcie':'Metadane'}: {syncLabel(job?[job]:[])}</Text>{job?.synced_at&&<Text>Ostatnie potwierdzenie: {formatDate(job.synced_at)}</Text>}{job?.last_error&&<Text style={{color:colors.error}}>{job.last_error}</Text>}</View>;
      })}</AppCard><AppCard><Text variant="titleMedium">Notatki i zdjęcie</Text><Text>{o.notes||'Brak notatek'}</Text><Text>Aktualizacja: {formatDate(o.updatedAt)}</Text>
      {o.imageSource&&<Text>Zdjęcie: {o.imageSource==='camera'?'Klatka detekcji':'Dodane ręcznie'}</Text>}{uri&&!imageError?<Image source={{uri}} style={{width:'100%',height:220,borderRadius:8}} resizeMode="contain" onError={()=>setImageError(true)}/>:<Text>{o.imageReference?'Plik zdjęcia niedostępny':'Brak zdjęcia'}</Text>}
      <Text style={styles.muted}>{o.imageSource==='camera'?'Zdjęcie pochodzi z klatki wykorzystanej do detekcji.':'Zdjęcie z galerii nie jest dowodem detekcji AI.'}</Text>
      <AppButton label={o.imageReference?'Zmień zdjęcie':'Dodaj zdjęcie'} disabled={photoBusy||busy} onPress={()=>void changePhoto()}/>
      {!!o.imageReference&&<AppButton secondary label="Usuń zdjęcie" disabled={photoBusy||busy} onPress={()=>Alert.alert('Usunąć zdjęcie?','Powiązany plik zostanie usunięty.',[{text:'Anuluj',style:'cancel'},{text:'Usuń',style:'destructive',onPress:()=>void dispatch({type:'photo',id:o.id})}])}/>}
      </AppCard>
      {editing?<ObservationEditor observation={o} onClose={()=>setEditing(false)}/>:<AppButton label="Edytuj obserwację" secondary disabled={busy||photoBusy} onPress={()=>setEditing(true)}/>}
      <AppCard><Text variant="titleMedium">Weryfikacja obserwacji</Text><AppButton label="Potwierdź obserwację" disabled={busy||editing||o.verificationStatus==='confirmed'} onPress={()=>dispatch({type:'verify',id:o.id,status:'confirmed'})}/><AppButton label="Odrzuć obserwację" secondary disabled={busy||editing||o.verificationStatus==='rejected'} onPress={()=>dispatch({type:'verify',id:o.id,status:'rejected'})}/><AppButton label="Przywróć do weryfikacji" secondary disabled={busy||editing||o.verificationStatus==='pending'} onPress={()=>dispatch({type:'verify',id:o.id,status:'pending'})}/></AppCard>
    </>:<EmptyState title="Nie znaleziono obserwacji" description="Wróć do rejestru i wybierz istniejący znak."/>}
  </ScreenContainer>;
}
const styles=StyleSheet.create({screen:{flex:1,backgroundColor:colors.background},content:{padding:16,gap:10,paddingBottom:24},header:{gap:10,marginBottom:8},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:4},muted:{color:colors.muted}});
