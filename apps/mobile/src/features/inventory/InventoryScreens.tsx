import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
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
  const items=filterObservations(allObservations(state.sessions),query,category,status);
  return <SafeAreaView style={styles.screen} edges={['top','left','right']}><FlatList
    data={items} keyExtractor={o=>o.id} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}
    ListHeaderComponent={<View style={styles.header}><ScreenHeader title="Rejestr znaków" subtitle="Obserwacje demonstracyjne · offline"/>
      <Searchbar placeholder="Kod lub nazwa znaku" value={query} onChangeText={setQuery}/>
      <Text variant="labelMedium" style={styles.muted}>Kategoria</Text><FilterChips options={(Object.keys(categories) as SignCategory[]).map(value=>({value,label:categories[value]}))} value={category} onChange={setCategory}/>
      <Text variant="labelMedium" style={styles.muted}>Weryfikacja</Text><FilterChips options={(Object.keys(verificationLabels) as VerificationStatus[]).map(value=>({value,label:verificationLabels[value]}))} value={status} onChange={setStatus}/>
      <View style={styles.row}><Text>Wyniki: {items.length}</Text><AppButton label="Wyczyść filtry" secondary onPress={()=>{setQuery('');setCategory(undefined);setStatus(undefined);}}/></View></View>}
    renderItem={({item})=><AppCard><ObservationRow observation={item} onPress={()=>router.push({pathname:'/sign-details',params:{id:item.id}})}/></AppCard>}
    ListEmptyComponent={<EmptyState title="Brak obserwacji" description="Rozpocznij demonstrację lub wyczyść filtry." icon={<ScanLine color={colors.muted} size={32}/>}/>}
  /></SafeAreaView>;
}
export function SignDetailsScreen() {
  const router=useRouter();
  const {id}=useLocalSearchParams<{id?:string}>();
  const {state,dispatch}=useInventory();
  const o=allObservations(state.sessions).find(x=>x.id===id);
  const session=state.sessions.find(s=>s.id===o?.sessionId);
  return <ScreenContainer><ScreenHeader title="Szczegóły znaku" subtitle="Karta obserwacji" onBack={()=>router.back()}/>
    {o?<><AppCard><Badge label="DEMO · SYMULACJA"/><View style={{alignItems:'center',padding:12}}><SignGraphic code={o.signCode} value={o.value} size={120}/></View><Text variant="headlineSmall">{o.signCode} · {o.signName}</Text><Text style={styles.muted}>{categories[o.category]}</Text><VerificationIndicator observation={o}/>
      <Text>Symulowana pewność: {Math.round(o.confidence*100)}%</Text><Text>Wykryto: {formatDate(o.detectedAt)}</Text><Text>Źródło: {o.source==='simulation'?'Symulacja':'Edge AI'}</Text></AppCard>
      <AppCard><MapPin size={24} color={colors.primaryLight}/><Text variant="titleMedium">Lokalizacja demonstracyjna</Text><Text>Szerokość: {o.latitude.toFixed(6)}</Text><Text>Długość: {o.longitude.toFixed(6)}</Text><Text style={styles.muted}>Współrzędne przykładowe, nie pochodzą z GPS telefonu.</Text></AppCard>
      {session&&<AppCard><Text variant="titleMedium">Powiązany przejazd</Text><Text>{session.name}</Text><AppButton label="Szczegóły przejazdu" secondary onPress={()=>router.push({pathname:'/session-details',params:{id:session.id}})}/></AppCard>}
      <AppCard><Text variant="titleMedium">Weryfikacja obserwacji</Text><AppButton label="Potwierdź obserwację" disabled={o.verificationStatus==='confirmed'} onPress={()=>dispatch({type:'verify',id:o.id,status:'confirmed'})}/><AppButton label="Odrzuć obserwację" secondary disabled={o.verificationStatus==='rejected'} onPress={()=>dispatch({type:'verify',id:o.id,status:'rejected'})}/><AppButton label="Przywróć do weryfikacji" secondary disabled={o.verificationStatus==='pending'} onPress={()=>dispatch({type:'verify',id:o.id,status:'pending'})}/></AppCard>
    </>:<EmptyState title="Nie znaleziono obserwacji" description="Wróć do rejestru i wybierz istniejący znak."/>}
  </ScreenContainer>;
}
const styles=StyleSheet.create({screen:{flex:1,backgroundColor:colors.background},content:{padding:16,gap:10,paddingBottom:24},header:{gap:10,marginBottom:8},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:4},muted:{color:colors.muted}});
