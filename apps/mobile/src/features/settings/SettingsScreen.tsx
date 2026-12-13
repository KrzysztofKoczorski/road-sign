import { useRouter } from 'expo-router';
import { Text } from 'react-native-paper';
import { AppButton, AppCard, ScreenContainer, ScreenHeader, StatusIndicator } from '../../components/ui';
import { useBackendStatus } from '../../hooks/useBackendStatus';
import { colors } from '../../theme';
import type { BackendStatus } from '../../services/api/client';
const labels: Record<BackendStatus, string> = { unconfigured: 'Nie skonfigurowano API', checking: 'Sprawdzanie…', available: 'API dostępne', unavailable: 'API niedostępne' };
export default function SettingsScreen() {
  const router = useRouter();
  const { status, refresh } = useBackendStatus();
  return <ScreenContainer><ScreenHeader title="Ustawienia" subtitle="Konfiguracja i diagnostyka" onBack={() => router.back()} />
    <AppCard><Text variant="titleMedium">Backend (opcjonalny)</Text><StatusIndicator label={labels[status]} tone={status === 'available' ? 'success' : status === 'unavailable' ? 'warning' : 'neutral'} /><Text style={{ color: colors.muted }}>Adres ustawia się przez EXPO_PUBLIC_API_URL. Status dotyczy endpointu /health, a nie synchronizacji danych.</Text><AppButton label="Sprawdź połączenie" secondary onPress={refresh} disabled={status === 'checking'} /></AppCard>
    <AppCard><Text variant="titleMedium">Aplikacja</Text><Text style={{ color: colors.muted }}>RoadSign Edge Inventory • 0.1.0</Text><StatusIndicator label="Nawigacja dostępna offline" tone="success" /><Text style={{ color: colors.muted }}>Motyw ciemny · Android · etap 1</Text></AppCard>
  </ScreenContainer>;
}
