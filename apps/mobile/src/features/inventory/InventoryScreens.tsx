import { useRouter } from 'expo-router';
import { Text } from 'react-native-paper';
import { ScanLine, MapPin } from 'lucide-react-native';
import { AppButton, AppCard, Badge, EmptyState, ScreenContainer, ScreenHeader } from '../../components/ui';
import { colors } from '../../theme';

export function InventoryScreen() {
  const router = useRouter();
  return <ScreenContainer tab><ScreenHeader title="Rejestr znaków" subtitle="Lokalna ewidencja obserwacji" />
    <AppCard><EmptyState title="Brak zarejestrowanych znaków" description="Obserwacje pojawią się po wdrożeniu rejestru." icon={<ScanLine color={colors.muted} size={32} />} /></AppCard>
    <AppButton label="Podgląd szczegółów znaku" secondary onPress={() => router.push('/sign-details')} />
  </ScreenContainer>;
}
export function SignDetailsScreen() {
  const router = useRouter();
  return <ScreenContainer><ScreenHeader title="Szczegóły znaku" subtitle="Karta obserwacji" onBack={() => router.back()} />
    <AppCard><Badge label="DEMO" /><EmptyState title="Brak zdjęcia i klasy znaku" description="Informacje o detekcji będą widoczne w kolejnych etapach." icon={<ScanLine color={colors.muted} size={40} />} /></AppCard>
    <AppCard><MapPin size={22} color={colors.muted} /><Text variant="titleMedium">Lokalizacja</Text><Text style={{ color: colors.muted }}>Brak współrzędnych</Text></AppCard>
  </ScreenContainer>;
}
