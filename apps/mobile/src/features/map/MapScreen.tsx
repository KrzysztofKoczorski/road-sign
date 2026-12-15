import { useMemo, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useRouter } from 'expo-router';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { AppButton, AppCard, EmptyState, ScreenContainer, ScreenHeader } from '../../components/ui';
import { colors } from '../../theme';
import { useInventory } from '../demo/InventoryProvider';
import { FilterChips, VerificationIndicator } from '../demo/InventoryUI';
import { categories, formatDate, verificationLabels, type SignCategory, type ObservationSource, type VerificationStatus } from '../demo/model';
import { filterMapObservations, projectPoints } from './model';

const categoryColors: Record<SignCategory,string> = {warning:colors.warning,prohibition:colors.error,mandatory:'#60A5FA',information:colors.primaryLight};
const PAGE_SIZE=20, MARKER_LIMIT=300;
export default function MapScreen() {
  const router=useRouter();
  const {state}=useInventory();
  const [source,setSource]=useState<ObservationSource>();
  const [category,setCategory]=useState<SignCategory>();
  const [status,setStatus]=useState<VerificationStatus>();
  const [sessionId,setSessionId]=useState<string>();
  const [selectedId,setSelectedId]=useState<string>();
  const [page,setPage]=useState(0);
  const {points,missing}=useMemo(()=>filterMapObservations(state.sessions,{source,category,status,sessionId}),[state.sessions,source,category,status,sessionId]);
  const selected=points.find(p=>p.id===selectedId);
  const plotted=useMemo(()=>projectPoints(points),[points]);
  const visible=plotted.slice(0,MARKER_LIMIT);
  const selectedMarker=plotted.find(p=>p.observation.id===selectedId);
  const markers=selectedMarker?[...visible.filter(p=>p.observation.id!==selectedId),selectedMarker]:visible;
  const lastPage=Math.max(0,Math.ceil(points.length/PAGE_SIZE)-1), currentPage=Math.min(page,lastPage);
  const resetSelection=()=>{setSelectedId(undefined);setPage(0);};
  return <ScreenContainer tab>
    <ScreenHeader title="Mapa obserwacji" subtitle="Pozycje detekcji · schemat offline"/>
    <AppCard>
      <Text variant="labelMedium">Źródło</Text>
      <FilterChips<ObservationSource> options={[{value:'simulation',label:'DEMO'},{value:'edge-ai',label:'LIVE'}]} value={source} onChange={v=>{setSource(v);resetSelection();}}/>
      <Text variant="labelMedium">Kategoria</Text>
      <FilterChips options={(Object.keys(categories) as SignCategory[]).map(value=>({value,label:categories[value]}))} value={category} onChange={v=>{setCategory(v);resetSelection();}}/>
      <Text variant="labelMedium">Weryfikacja</Text>
      <FilterChips options={(Object.keys(verificationLabels) as VerificationStatus[]).map(value=>({value,label:verificationLabels[value]}))} value={status} onChange={v=>{setStatus(v);resetSelection();}}/>
      <Text variant="labelMedium">Przejazd (przewiń poziomo)</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <FilterChips<string> options={state.sessions.map(s=>({value:s.id,label:s.name+' · '+s.mode.toUpperCase()}))} value={sessionId} onChange={v=>{setSessionId(v);resetSelection();}}/>
      </ScrollView>
      <AppButton secondary label="Wyczyść filtry" onPress={()=>{setSource(undefined);setCategory(undefined);setStatus(undefined);setSessionId(undefined);resetSelection();}}/>
    </AppCard>
    <AppCard>
      <Text variant="titleMedium">{points.length} punktów · {missing} bez lokalizacji</Text>
      {points.length?<><Svg width="100%" height={280} viewBox="0 0 320 280">
        <Rect width={320} height={280} rx={10} fill={colors.background}/>
        {[40,80,120,160,200,240,280].map(x=><Line key={'x'+x} x1={x} y1={0} x2={x} y2={280} stroke={colors.border} strokeWidth={0.7}/>)}
        {[40,80,120,160,200,240].map(y=><Line key={'y'+y} x1={0} y1={y} x2={320} y2={y} stroke={colors.border} strokeWidth={0.7}/>)}
        <SvgText x={12} y={18} fill={colors.muted} fontSize={10}>N ↑</SvgText>
        {markers.map(({observation:o,x,y})=><G key={o.id} onPress={()=>setSelectedId(o.id)}>
          <Circle cx={x} cy={y} r={13} fill={categoryColors[o.category]} stroke={o.source==='simulation'?colors.text:colors.background} strokeWidth={o.id===selectedId?3:1.5} strokeDasharray={o.source==='simulation'?[3,2]:undefined}/>
          <SvgText x={x} y={y+3} textAnchor="middle" fill={colors.background} fontSize={8} fontWeight="bold">{o.signCode}</SvgText>
        </G>)}
      </Svg>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(Object.keys(categories) as SignCategory[]).map(c=><Text key={c} style={{color:categoryColors[c]}}>● {categories[c]}</Text>)}</View>
      <Text variant="bodySmall" style={{color:colors.muted}}>Przerywany obrys: DEMO · pełny obrys: LIVE. Widok dopasowany do wyników. Bez podkładu drogowego i bez fikcyjnej trasy. Współrzędne oznaczają pozycję urządzenia lub korektę, nie dokładną pozycję znaku.</Text>
      {points.length>MARKER_LIMIT&&<Text style={{color:colors.warning}}>Rysowane jest maks. {MARKER_LIMIT} najnowszych punktów i wybrany punkt. Wszystkie są dostępne na liście.</Text>}
      </>:<EmptyState title="Brak punktów" description="Zmień filtry lub zapisz obserwację z lokalizacją."/>}
    </AppCard>
    {selected&&<AppCard>
      <Text variant="titleMedium">{selected.signCode} · {selected.signName}</Text>
      <Text>{selected.source==='simulation'?'DEMO – symulacja':'LIVE – Edge AI'} · {categories[selected.category]}</Text>
      <Text>{selected.source==='simulation'?'Symulowana pewność':'Pewność pierwotnej detekcji'}: {Math.round(selected.confidence*100)}%</Text>
      <Text>{formatDate(selected.detectedAt)}</Text><VerificationIndicator observation={selected}/>
      <Text>GPS: {selected.latitude.toFixed(6)}, {selected.longitude.toFixed(6)} · dokładność {selected.gpsAccuracyMeters==null?'—':Math.round(selected.gpsAccuracyMeters)+' m'}</Text>
      <AppButton label="Szczegóły obserwacji" onPress={()=>router.push({pathname:'/sign-details',params:{id:selected.id}})}/>
      <AppButton secondary label="Otwórz pozycję na mapie OSM" onPress={()=>Alert.alert('Otworzyć mapę online?','Współrzędne wybranej obserwacji zostaną przekazane do OpenStreetMap w przeglądarce.',[{text:'Anuluj',style:'cancel'},{text:'Otwórz',onPress:()=>{const {latitude,longitude}=selected;void Linking.openURL('https://www.openstreetmap.org/?mlat='+latitude+'&mlon='+longitude+'#map=17/'+latitude+'/'+longitude).catch(()=>Alert.alert('Nie można otworzyć mapy'));}}])}/>
    </AppCard>}
    {!!points.length&&<AppCard>
      <Text variant="titleMedium">Punkty na liście</Text>
      <Text variant="bodySmall">Wybierz punkt także wtedy, gdy markery się nakładają.</Text>
      {points.slice(currentPage*PAGE_SIZE,(currentPage+1)*PAGE_SIZE).map(o=><Pressable key={o.id} accessibilityRole="button" onPress={()=>setSelectedId(o.id)} style={{paddingVertical:12,borderBottomWidth:1,borderColor:colors.border}}><Text style={{color:o.id===selectedId?colors.primaryLight:colors.text}}>{o.signCode} · {o.signName}</Text><Text variant="bodySmall" style={{color:colors.muted}}>{o.source==='simulation'?'DEMO':'LIVE'} · {formatDate(o.detectedAt)}</Text></Pressable>)}
      <Text>Strona {currentPage+1} z {lastPage+1}</Text>
      <View style={{flexDirection:'row',justifyContent:'space-between'}}><AppButton secondary label="Wstecz" disabled={!currentPage} onPress={()=>setPage(currentPage-1)}/><AppButton secondary label="Dalej" disabled={currentPage>=lastPage} onPress={()=>setPage(currentPage+1)}/></View>
    </AppCard>}
  </ScreenContainer>;
}
