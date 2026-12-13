import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text } from 'react-native-paper';
import { Camera, Route, MapPin, ClipboardCheck } from 'lucide-react-native';
import { AppButton, AppCard, Badge, EmptyState, ScreenContainer, ScreenHeader, StatusIndicator } from '../../components/ui';
import { colors } from '../../theme';

export function SessionsScreen() {
  const router = useRouter();
  return <ScreenContainer tab><ScreenHeader title="Przejazdy" subtitle="Historia sesji inwentaryzacyjnych" />
    <AppButton label="Nowy przejazd" onPress={() => router.push('/session-setup')} />
    <AppCard><EmptyState title="Brak zapisanych przejazdów" description="Historia sesji będzie dostępna w kolejnych etapach." icon={<Route color={colors.muted} size={32} />} /></AppCard>
    <AppButton label="Podgląd szczegółów" secondary onPress={() => router.push({ pathname: '/session-details', params: { demo: '1' } })} />
  </ScreenContainer>;
}
export function SessionSetupScreen() {
  const router = useRouter();
  const { demo } = useLocalSearchParams<{ demo?: string }>();
  const isDemo = demo === '1';
  return <ScreenContainer><ScreenHeader title={isDemo ? 'Demonstracja' : 'Nowy przejazd'} subtitle="Przygotowanie sesji" onBack={() => router.back()} />
    <AppCard><Badge label="PODGLĄD INTERFEJSU" /><Text variant="titleMedium">Przygotowanie urządzenia</Text><StatusIndicator label="Kamera — jeszcze niedostępna" /><StatusIndicator label="GPS — jeszcze niedostępny" /><StatusIndicator label="Model AI — jeszcze niedostępny" /><Text style={{ color: colors.muted }}>Na tym etapie można przejść przez układ ekranów. Nie rozpoczyna się rejestracja ani detekcja.</Text></AppCard>
    <AppButton label="Podgląd sesji" onPress={() => router.push('/active-session')} />
  </ScreenContainer>;
}
export function ActiveSessionScreen() {
  const router = useRouter();
  return <ScreenContainer><ScreenHeader title="Sesja przejazdu" subtitle="Podgląd ekranów" onBack={() => router.back()} />
    <Badge label="DEMO · BEZ DETEKCJI" /><AppCard><EmptyState title="Obraz kamery" description="Podgląd kamery zostanie dodany w etapie 4." icon={<Camera color={colors.muted} size={48} />} /></AppCard>
    <AppCard><Text variant="titleMedium">Obserwacje: 0</Text><StatusIndicator label="Lokalizacja nieaktywna" /><MapPin color={colors.muted} size={22} /></AppCard>
    <AppButton label="Podgląd podsumowania" onPress={() => router.replace('/session-summary')} />
  </ScreenContainer>;
}
export function SessionSummaryScreen() {
  const router = useRouter();
  return <ScreenContainer><ScreenHeader title="Podsumowanie" subtitle="Podgląd zakończenia przejazdu" onBack={() => router.back()} />
    <AppCard><Badge label="DEMO · BRAK ZAPISU" /><ClipboardCheck color={colors.primaryLight} size={30} /><Text variant="titleLarge">Nie zapisano sesji</Text><Text style={{ color: colors.muted }}>Czas, trasa i obserwacje nie są jeszcze rejestrowane.</Text></AppCard>
    <AppButton label="Wróć do startu" onPress={() => router.dismissTo('/')} />
    <AppButton label="Szczegóły przejazdu" secondary onPress={() => router.push('/session-details')} />
  </ScreenContainer>;
}
export function SessionDetailsScreen() {
  const router = useRouter();
  return <ScreenContainer><ScreenHeader title="Szczegóły przejazdu" subtitle="Podgląd danych sesji" onBack={() => router.back()} />
    <AppCard><Badge label="DEMO" /><EmptyState title="Brak danych sesji" description="Czas, lokalizacja oraz znaki pojawią się po wdrożeniu obsługi przejazdów." icon={<Route color={colors.muted} size={32} />} /></AppCard>
  </ScreenContainer>;
}
