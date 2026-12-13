import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Text } from 'react-native-paper';
import { ArrowLeft, ChevronRight } from 'lucide-react-native';
import { colors, spacing } from '../../theme';

export function ScreenContainer({ children, tab = false }: { children: ReactNode; tab?: boolean }) {
  return <SafeAreaView style={s.screen} edges={tab ? ['top', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}>
    <ScrollView contentContainerStyle={s.content}>{children}</ScrollView>
  </SafeAreaView>;
}
export function ScreenHeader({ title, subtitle, action, onBack }: { title: string; subtitle?: string; action?: ReactNode; onBack?: () => void }) {
  return <View style={s.row}>
    {onBack && <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Wróć" style={s.iconButton}><ArrowLeft color={colors.text} size={22} /></Pressable>}
    <View style={s.grow}><Text variant="headlineSmall" style={s.title}>{title}</Text>{subtitle && <Text style={s.muted}>{subtitle}</Text>}</View>{action}
  </View>;
}
export function AppCard({ children }: { children: ReactNode }) { return <View style={s.card}>{children}</View>; }
export function AppButton({ label, onPress, icon, secondary = false, disabled = false }: { label: string; onPress?: () => void; icon?: ReactNode; secondary?: boolean; disabled?: boolean }) {
  return <Button mode={secondary ? 'outlined' : 'contained'} onPress={onPress} disabled={disabled} icon={icon ? () => icon : undefined} contentStyle={s.buttonContent} style={s.button}>{label}</Button>;
}
export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) { return <View style={s.row}><Text variant="titleMedium" style={[s.title, s.grow]}>{title}</Text>{action}</View>; }
export function StatCard({ label, value, icon }: { label: string; value: string; icon: ReactNode }) { return <View style={s.stat}>{icon}<Text variant="headlineMedium" style={s.title}>{value}</Text><Text variant="bodySmall" style={s.muted}>{label}</Text></View>; }
export function StatusIndicator({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'error' }) {
  const color = { neutral: colors.muted, success: colors.primaryLight, warning: colors.warning, error: colors.error }[tone];
  return <View style={s.status}><View style={[s.dot, { backgroundColor: color }]} /><Text variant="labelMedium" style={{ color }}>{label}</Text></View>;
}
export function Badge({ label }: { label: string }) { return <View style={s.badge}><Text variant="labelSmall" style={{ color: colors.warning }}>{label}</Text></View>; }
export function EmptyState({ title, description, icon }: { title: string; description: string; icon?: ReactNode }) { return <View style={s.empty}>{icon}<Text variant="titleMedium" style={s.title}>{title}</Text><Text style={[s.muted, s.center]}>{description}</Text></View>; }
export function LoadingState({ label = 'Ładowanie…' }: { label?: string }) { return <View style={s.empty}><ActivityIndicator color={colors.primary} /><Text style={s.muted}>{label}</Text></View>; }
export function ErrorState({ description, onRetry }: { description: string; onRetry?: () => void }) { return <View style={s.empty}><Text style={{ color: colors.error }}>{description}</Text>{onRetry && <AppButton label="Ponów" onPress={onRetry} secondary />}</View>; }
export function ListItem({ title, subtitle, icon, onPress }: { title: string; subtitle: string; icon?: ReactNode; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.list, pressed && { opacity: 0.7 }]}>{icon}<View style={s.grow}><Text variant="titleSmall" style={s.title}>{title}</Text><Text variant="bodySmall" style={s.muted}>{subtitle}</Text></View><ChevronRight size={18} color={colors.muted} /></Pressable>;
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background }, content: { padding: spacing.xl, gap: spacing.lg, paddingBottom: spacing.xxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, grow: { flex: 1 },
  title: { color: colors.text, fontWeight: '700' }, muted: { color: colors.muted }, center: { textAlign: 'center' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: 16, borderColor: colors.border, borderWidth: 1, padding: spacing.lg, gap: spacing.md },
  button: { borderRadius: 12 }, buttonContent: { minHeight: 50 },
  stat: { flex: 1, minWidth: 92, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: spacing.md, gap: spacing.sm },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }, dot: { width: 8, height: 8, borderRadius: 4 },
  badge: { alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.warning, borderRadius: 6, paddingVertical: 3, paddingHorizontal: 8 },
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  list: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 60, paddingVertical: spacing.sm },
});
