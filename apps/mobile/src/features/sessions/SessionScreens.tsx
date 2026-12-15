import { syncLabel } from '../sync/useSync';
import { apiUrl } from '../../services/api/client';
import { confirmCsv } from '../../services/export/shareCsv';
import { useState } from 'react';
import { LiveCapture, LiveReadiness } from '../capture/LiveCapture';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Searchbar, Text, TextInput } from 'react-native-paper';
import { Route, ClipboardCheck } from 'lucide-react-native';
import { AppButton, AppCard, Badge, EmptyState, ScreenContainer, ScreenHeader, StatusIndicator } from '../../components/ui';
import { colors } from '../../theme';
import { useInventory } from '../demo/InventoryProvider';
import { DemoPreview } from '../demo/DemoPreview';
import { FilterChips, Metric, ObservationRow, SessionRow } from '../demo/InventoryUI';
import { categories, currentSession, filterSessions, formatDate, formatDistance, formatDuration, sessionLabels, statistics, type DrivingSession, type SessionStatus } from '../demo/model';

export function SessionsScreen() {
  const router = useRouter();
  const {state} = useInventory();
  const [query,setQuery] = useState('');
  const [status,setStatus] = useState<SessionStatus>();
  const [mode,setMode]=useState<'demo'|'live'>();
  const items = filterSessions(state.sessions.filter(s=>!mode||s.mode===mode),query,status);
  const active = currentSession(state);
  return <ScreenContainer tab><ScreenHeader title="Przejazdy" subtitle="Historia sesji DEMO i LIVE"/>
    <AppButton label={active?'Wróć do sesji':'Nowy przejazd'} onPress={()=>router.push(active?'/active-session':'/session-setup')}/>
    <Searchbar placeholder="Szukaj przejazdu" value={query} onChangeText={setQuery}/>
    <FilterChips<'demo'|'live'> options={[{value:'demo',label:'DEMO'},{value:'live',label:'LIVE'}]} value={mode} onChange={setMode}/>
    <FilterChips options={(Object.keys(sessionLabels) as SessionStatus[]).map(value=>({value,label:sessionLabels[value]}))} value={status} onChange={setStatus}/>
    <Text style={{color:colors.muted}}>Wyniki: {items.length}</Text>
    <AppCard>{items.length?items.map(s=><SessionRow key={s.id} session={s} onPress={()=>router.push({pathname:'/session-details',params:{id:s.id}})}/>):<EmptyState title="Brak przejazdów" description="Rozpocznij sesję lub zmień filtry." icon={<Route color={colors.muted} size={32}/>}/>}</AppCard>
  </ScreenContainer>;
}
export function SessionSetupScreen() {
  const router=useRouter();
  const {state,dispatch,busy}=useInventory();
  const [name,setName]=useState('');
  const [mode,setMode]=useState<'demo'|'live'>('demo');
  const [liveReady,setLiveReady]=useState(false);
  const active=currentSession(state);
  const {demo}=useLocalSearchParams<{demo?:string}>();
  return <ScreenContainer><ScreenHeader title={demo==='1'?'Demonstracja':'Nowy przejazd'} subtitle="Przygotowanie sesji" onBack={()=>router.back()}/>
    <TextInput mode="outlined" label="Nazwa przejazdu (opcjonalna)" value={name} onChangeText={setName} maxLength={100} disabled={!!active}/>
    <AppCard><Badge label={mode==='demo'?'WYBRANY · DEMO':'DEMO'}/><AppButton secondary label="Wybierz DEMO" disabled={!!active} onPress={()=>setMode('demo')}/><Text variant="titleLarge">Tryb demonstracyjny</Text><Text style={styles.muted}>Powtarzalna symulacja znaków, pozycji i dystansu. Bez kamery, GPS, modelu AI oraz połączenia z internetem.</Text><StatusIndicator label="Gotowy do uruchomienia" tone="success"/></AppCard>
    <AppCard><Badge label={mode==='live'?'WYBRANY · LIVE':'LIVE'}/><Text variant="titleMedium">Rzeczywista sesja</Text><AppButton label="Wybierz LIVE" disabled={!!active} secondary onPress={()=>setMode('live')}/></AppCard>{mode==='live'&&!active&&<LiveReadiness onReady={setLiveReady}/>}
    <AppButton label={active?'Wróć do istniejącej sesji':mode==='live'?'Rozpocznij LIVE':'Rozpocznij demonstrację'} disabled={busy||(!active&&mode==='live'&&!liveReady)} onPress={async()=>{if(active||await dispatch({type:'start',name,mode,now:Date.now()}))router.replace('/active-session');}}/>
  </ScreenContainer>;
}
export function ActiveSessionScreen() {
  const router=useRouter();
  const {state,dispatch,busy}=useInventory();
  const session=currentSession(state);
  if(!session)return <ScreenContainer><ScreenHeader title="Sesja przejazdu" onBack={()=>router.back()}/><EmptyState title="Brak aktywnej sesji" description="Rozpocznij nowy przejazd."/><AppButton label="Nowy przejazd" onPress={()=>router.replace('/session-setup')}/></ScreenContainer>;
  const last=session.observations.at(-1);
  const paused=session.status==='paused';
  const finish=async()=>{if(await dispatch({type:'finish',id:session.id,now:Date.now()}))router.replace({pathname:'/session-summary',params:{id:session.id}});};
  return <SafeAreaView style={styles.screen}><ScrollView style={{flex:1}} contentContainerStyle={styles.content}>
    <ScreenHeader title="Sesja przejazdu" subtitle={session.name} onBack={()=>router.dismissTo('/')}/>
    <Badge label={session.mode==='demo'?'TRYB DEMONSTRACYJNY':'LIVE · EDGE INVENTORY'}/>{session.mode==='demo'?<DemoPreview observation={last}/>:<LiveCapture session={session}/>}
    <AppCard><StatusIndicator label={paused?'Wstrzymano':session.mode==='demo'?'Symulacja aktywna':'Sesja LIVE aktywna'} tone={paused?'warning':'success'}/>
      <View style={styles.metrics}><Metric label="Czas aktywny" value={formatDuration(session.duration)}/><Metric label={session.mode==='demo'?'Dystans demo':'Dystans GPS'} value={formatDistance(session.distance)}/><Metric label="Obserwacje" value={String(session.observations.length)}/></View>
      <Text variant="titleSmall">Ostatnia obserwacja</Text><Text style={styles.muted}>{last?last.signCode+' · '+last.signName+' · '+Math.round(last.confidence*100)+'%'+(session.mode==='demo'?' (demo)':''):session.mode==='demo'?'Oczekiwanie na pierwszą symulowaną detekcję…':'Brak obserwacji AI'}</Text>
    </AppCard><Text style={styles.muted}>{session.mode==='demo'?'Po wyjściu z ekranu symulacja pozostaje aktywna; w tle nie nalicza czasu.':'Kamera i GPS działają tylko na aktywnym ekranie. Po opuszczeniu sesja jest wstrzymywana.'}</Text>
  </ScrollView><View style={styles.controls}>
    <AppButton secondary label={paused?'Wznów':'Wstrzymaj'} disabled={busy} onPress={()=>dispatch({type:paused?'resume':'pause',id:session.id,now:Date.now()})}/>
    <AppButton label="Zakończ przejazd" disabled={busy} onPress={finish}/>
    <AppButton secondary label="Anuluj sesję" disabled={busy} onPress={()=>Alert.alert('Anulować przejazd?','Dotychczasowe obserwacje pozostaną w historii jako anulowana sesja.',[{text:'Wróć',style:'cancel'},{text:'Anuluj sesję',style:'destructive',onPress:async()=>{if(await dispatch({type:'cancel',id:session.id,now:Date.now()}))router.dismissTo('/');}}])}/>
  </View></SafeAreaView>;
}
function SessionFacts({session:s}: {session:DrivingSession}) {
  const stats=statistics([s]);
  const {sync}=useInventory();
  const jobs=sync.jobs.filter(j=>j.session_id===s.id);
  return <><AppCard><Badge label={s.mode==='demo'?'DEMO · DANE SYMULOWANE':'LIVE · DANE RZECZYWISTE'}/><Text variant="titleLarge">{s.name}</Text><StatusIndicator label={sessionLabels[s.status]} tone={s.status==='completed'?'success':s.status==='cancelled'?'error':'warning'}/>
    <Text style={styles.muted}>Start: {formatDate(s.startedAt)}</Text><Text style={styles.muted}>Koniec: {s.finishedAt?formatDate(s.finishedAt):'—'}</Text>
    <View style={styles.metrics}><Metric label="Czas aktywny" value={formatDuration(s.duration)}/><Metric label="Dystans" value={formatDistance(s.distance)}/><Metric label="Obserwacje" value={String(stats.count)}/><Metric label="Śr. pewność" value={stats.average===null?'—':Math.round(stats.average*100)+'%'}/><Metric label="Do weryfikacji" value={String(stats.pending)}/></View></AppCard>
    <AppCard><Text variant="titleMedium">Synchronizacja</Text><StatusIndicator label={syncLabel(jobs)}/><Text>Obserwacje na serwerze: {jobs.filter(j=>j.kind==='observation'&&j.status==='synced').length}/{s.observations.length}</Text><Text>Zdjęcia oczekujące: {jobs.filter(j=>j.kind==='image'&&j.photo_reference&&j.status!=='synced').length}</Text>{jobs.length>0&&<AppButton secondary label="Synchronizuj przejazd" disabled={!apiUrl||sync.running} onPress={()=>void sync.run(s.id)}/>}</AppCard><AppCard><Text variant="titleMedium">Kategorie znaków</Text>{stats.byCategory.map(x=><View key={x.category} style={styles.line}><Text>{categories[x.category]}</Text><Text>{x.count}</Text></View>)}</AppCard></>;
}
export function SessionSummaryScreen() {
  const router=useRouter();
  const {id}=useLocalSearchParams<{id?:string}>();
  const {state}=useInventory();
  const session=state.sessions.find(s=>s.id===id&&s.status==='completed');
  return <ScreenContainer><ScreenHeader title="Podsumowanie" subtitle="Zakończony przejazd" onBack={()=>router.dismissTo('/')}/>
    {session?<><ClipboardCheck color={colors.primaryLight} size={32}/><SessionFacts session={session}/><AppCard><Text variant="titleMedium">Ostatnie znaki</Text>{session.observations.length?[...session.observations].reverse().slice(0,5).map(o=><ObservationRow key={o.id} observation={o} onPress={()=>router.push({pathname:'/sign-details',params:{id:o.id}})}/>):<Text style={styles.muted}>Brak obserwacji w sesji.</Text>}</AppCard>
    <AppButton label="Szczegóły przejazdu" onPress={()=>router.replace({pathname:'/session-details',params:{id:session.id}})}/><AppButton label="Rejestr znaków" secondary onPress={()=>router.dismissTo('/inventory')}/></>:<EmptyState title="Nie znaleziono zakończonej sesji" description="Wybierz przejazd w historii."/>}
    <AppButton label="Wróć do startu" secondary onPress={()=>router.dismissTo('/')}/>
  </ScreenContainer>;
}
export function SessionDetailsScreen() {
  const router=useRouter();
  const {id}=useLocalSearchParams<{id?:string}>();
  const {state}=useInventory();
  const session=state.sessions.find(s=>s.id===id);
  return <ScreenContainer><ScreenHeader title="Szczegóły przejazdu" onBack={()=>router.back()}/>
    {session?<><SessionFacts session={session}/>{(session.status==='active'||session.status==='paused')&&<AppButton label="Wróć do sesji" onPress={()=>router.push('/active-session')}/>}
    <AppButton label="Eksport przejazdu CSV" secondary onPress={()=>confirmCsv(session.observations,state.sessions)}/><AppCard><Text variant="titleMedium">Obserwacje ({session.observations.length})</Text>{session.observations.length?[...session.observations].reverse().map(o=><ObservationRow key={o.id} observation={o} onPress={()=>router.push({pathname:'/sign-details',params:{id:o.id}})}/>):<EmptyState title="Brak obserwacji" description="W tej sesji nie wykryto znaków."/>}</AppCard></>:<EmptyState title="Nie znaleziono przejazdu" description="Wróć do historii i wybierz istniejącą sesję."/>}
  </ScreenContainer>;
}
const styles=StyleSheet.create({screen:{flex:1,backgroundColor:colors.background},content:{padding:16,gap:12},controls:{paddingHorizontal:16,paddingBottom:8,paddingTop:8,gap:6,backgroundColor:colors.surface},muted:{color:colors.muted},metrics:{flexDirection:'row',flexWrap:'wrap',gap:4},line:{flexDirection:'row',justifyContent:'space-between'}});
