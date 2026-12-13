import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { Settings, Route, ScanLine, ClipboardCheck, Play, WifiOff, ArrowRight, ShieldCheck } from 'lucide-react-native';
import { AppButton, AppCard, Badge, EmptyState, ScreenContainer, SectionHeader, StatCard, StatusIndicator } from '../../components/ui';
import { colors } from '../../theme';

export default function DashboardScreen() {
  const router = useRouter();
  return <ScreenContainer tab>
    <View style={s.row}><Image source={require('../../../assets/images/icon.png')} style={s.logo} /><View style={s.grow}><Text variant="titleLarge" style={s.strong}>RoadSign</Text><Text variant="labelSmall" style={s.muted}>EDGE INVENTORY / ANDROID</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Ustawienia" onPress={() => router.push('/settings')} style={s.settings}><Settings size={23} color={colors.muted} /></Pressable></View>
    <View style={s.intro}><Text variant="headlineMedium" style={s.strong}>Inwentaryzacja dróg</Text><Text variant="bodyMedium" style={s.muted}>Zarządzaj przejazdami i obserwacjami w jednym miejscu.</Text></View>
    <AppCard><View style={s.row}><ShieldCheck color={colors.primaryLight} size={24} /><View style={s.grow}><StatusIndicator label="Aplikacja gotowa" tone="success" /><Text style={s.muted} variant="bodySmall">Fundament mobilny • detekcja AI jeszcze niedostępna</Text></View></View></AppCard>
    <SectionHeader title="Podsumowanie" />
    <View style={s.stats}><StatCard label="Znaki" value="0" icon={<ScanLine color={colors.primaryLight} size={20} />} /><StatCard label="Przejazdy" value="0" icon={<Route color={colors.primaryLight} size={20} />} /><StatCard label="Do weryfikacji" value="0" icon={<ClipboardCheck color={colors.warning} size={20} />} /></View>
    <AppCard><Text variant="titleMedium" style={s.strong}>Rozpocznij inwentaryzację</Text><Text style={s.muted}>Przygotuj sesję albo zobacz układ demonstracyjny aplikacji.</Text><AppButton label="Nowy przejazd" icon={<Play color={colors.background} size={18} />} onPress={() => router.push('/session-setup')} /><AppButton label="Uruchom demonstrację" secondary onPress={() => router.push({ pathname: '/session-setup', params: { demo: '1' } })} /></AppCard>
    <SectionHeader title="Ostatnie przejazdy" action={<Pressable accessibilityRole="button" onPress={() => router.push('/sessions')}><View style={s.row}><Text style={{ color: colors.primaryLight }}>Wszystkie</Text><ArrowRight size={16} color={colors.primaryLight} /></View></Pressable>} />
    <AppCard><EmptyState title="Brak przejazdów" description="Historia pojawi się po wdrożeniu obsługi sesji." icon={<Route color={colors.muted} size={28} />} /></AppCard>
    <AppCard><View style={s.row}><WifiOff color={colors.primaryLight} size={23} /><View style={s.grow}><Text variant="titleSmall" style={s.strong}>Offline first</Text><Text style={s.muted} variant="bodySmall">Nawigacja nie wymaga połączenia z serwerem.</Text></View></View><Badge label="ETAP 1 · SZKIELET" /></AppCard>
  </ScreenContainer>;
}
const s = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 10 }, grow: { flex: 1 }, logo: { width: 48, height: 48, borderRadius: 12 }, strong: { fontWeight: '700', color: colors.text }, muted: { color: colors.muted }, settings: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, intro: { gap: 6 }, stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
