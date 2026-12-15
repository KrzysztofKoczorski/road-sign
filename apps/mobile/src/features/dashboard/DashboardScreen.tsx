import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { Settings, Route, ScanLine, ClipboardCheck, Play, WifiOff, ArrowRight, ShieldCheck } from 'lucide-react-native';
import { AppButton, AppCard, Badge, EmptyState, ScreenContainer, SectionHeader, StatCard, StatusIndicator } from '../../components/ui';
import { colors } from '../../theme';
import { useInventory } from '../demo/InventoryProvider';
import { FilterChips, SessionRow } from '../demo/InventoryUI';
import { currentSession, formatDistance, newestSessions, statistics } from '../demo/model';

export default function DashboardScreen() {
  const router = useRouter();
  const {state,sync}=useInventory();
  const [mode,setMode]=useState<'demo'|'live'|undefined>('live');
  const scoped=state.sessions.filter(s=>!mode||s.mode===mode);
  const stats=statistics(scoped);
  const active=currentSession(state);
  const recent=newestSessions(scoped.filter(s=>s.status==='completed'||s.status==='cancelled')).slice(0,3);
  return <ScreenContainer tab>
    <View style={s.row}><Image source={require('../../../assets/images/icon.png')} style={s.logo}/><View style={s.grow}><Text variant="titleLarge" style={s.strong}>RoadSign</Text><Text variant="labelSmall" style={s.muted}>EDGE INVENTORY / ANDROID</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Ustawienia" onPress={()=>router.push('/settings')} style={s.settings}><Settings size={23} color={colors.muted}/></Pressable></View>
    <View style={s.intro}><Text variant="headlineMedium" style={s.strong}>Inwentaryzacja dróg</Text><Text variant="bodyMedium" style={s.muted}>Zarządzaj przejazdami i obserwacjami w jednym miejscu.</Text></View>
    <AppCard><View style={s.row}><ShieldCheck color={colors.primaryLight} size={24}/><View style={s.grow}><StatusIndicator label="SQLite gotowe · offline" tone="success"/><Text style={s.muted} variant="bodySmall">DEMO i LIVE · lokalna inwentaryzacja</Text></View></View></AppCard>
    <AppCard><Text variant="titleMedium">Synchronizacja</Text><Text>{sync.running?'Synchronizacja w toku':sync.error?'Backend / synchronizacja wymaga uwagi':sync.jobs.some(j=>j.status!=='synced')?'Dane oczekują na wysłanie':'Brak oczekujących operacji'}</Text><Text>{sync.jobs.filter(j=>j.status!=='synced').length} operacji · zapis lokalny pozostaje aktywny</Text><AppButton label="Ustawienia synchronizacji" secondary onPress={()=>router.push('/settings')}/></AppCard>
    <SectionHeader title="Podsumowanie"/><Text style={s.muted}>DEMO: {state.sessions.filter(x=>x.mode==='demo').length} sesji · LIVE: {state.sessions.filter(x=>x.mode==='live').length} sesji. </Text>
    <FilterChips<'demo'|'live'> options={[{value:'live',label:'LIVE'},{value:'demo',label:'DEMO'}]} value={mode} onChange={setMode}/><Text style={s.muted}>{mode==='demo'?'Wyniki symulowane':mode==='live'?'Wyłącznie dane rzeczywiste':'Wyniki łączne – obejmują symulację'}</Text>
    <View style={s.stats}><StatCard label="Obserwacje" value={String(stats.count)} icon={<ScanLine color={colors.primaryLight} size={20}/>}/><StatCard label="Zakończone" value={String(stats.completed)} icon={<Route color={colors.primaryLight} size={20}/>}/></View>
    <View style={s.stats}><StatCard label="Do weryfikacji" value={String(stats.pending)} icon={<ClipboardCheck color={colors.warning} size={20}/>}/><StatCard label="Dystans łączny" value={formatDistance(stats.distance)} icon={<Route color={colors.primaryLight} size={20}/>}/></View>
    <AppCard><Text variant="titleMedium" style={s.strong}>{active?(active.status==='paused'?'Odnaleziono niezakończony przejazd':'Trwający przejazd'):'Rozpocznij inwentaryzację'}</Text><Text style={s.muted}>{active?active.name:'Przygotuj sesję lub uruchom demonstrację.'}</Text>
    {active?<AppButton label="Wróć do sesji" onPress={()=>router.push('/active-session')}/>:<><AppButton label="Nowy przejazd" icon={<Play color={colors.background} size={18}/>} onPress={()=>router.push('/session-setup')}/><AppButton label="Uruchom demonstrację" secondary onPress={()=>router.push({pathname:'/session-setup',params:{demo:'1'}})}/></>}</AppCard>
    <AppButton label="Mapa obserwacji" secondary onPress={()=>router.push('/map')}/>
    <SectionHeader title="Ostatnie przejazdy" action={<Pressable accessibilityRole="button" onPress={()=>router.push('/sessions')}><View style={s.row}><Text style={{color:colors.primaryLight}}>Wszystkie</Text><ArrowRight size={16} color={colors.primaryLight}/></View></Pressable>}/>
    <AppCard>{recent.length?recent.map(session=><SessionRow key={session.id} session={session} onPress={()=>router.push({pathname:'/session-details',params:{id:session.id}})}/>):<EmptyState title="Brak przejazdów" description="Rozpocznij pierwszą demonstrację." icon={<Route color={colors.muted} size={28}/>}/>}</AppCard>
    <AppCard><View style={s.row}><WifiOff color={colors.primaryLight} size={23}/><View style={s.grow}><Text variant="titleSmall" style={s.strong}>Offline first</Text><Text style={s.muted} variant="bodySmall">Sesje i weryfikacja działają bez serwera. Dane zapisane trwale w lokalnej bazie SQLite.</Text></View></View><Badge label="LIVE / DEMO"/></AppCard>
  </ScreenContainer>;
}
const s=StyleSheet.create({row:{flexDirection:'row',alignItems:'center',gap:10},grow:{flex:1},logo:{width:48,height:48,borderRadius:12},strong:{fontWeight:'700',color:colors.text},muted:{color:colors.muted},settings:{width:44,height:44,alignItems:'center',justifyContent:'center'},intro:{gap:6},stats:{flexDirection:'row',flexWrap:'wrap',gap:8}});
