import { MD3DarkTheme } from 'react-native-paper';

export const colors = {
  background: '#0F172A', surface: '#1E293B', primary: '#10B981',
  primaryLight: '#34D399', text: '#F8FAFC', muted: '#94A3B8',
  border: '#334155', warning: '#F59E0B', error: '#EF4444',
} as const;
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const theme = {
  ...MD3DarkTheme,
  roundness: 4,
  colors: {
    ...MD3DarkTheme.colors, primary: colors.primary, onPrimary: colors.background,
    background: colors.background, surface: colors.surface, onSurface: colors.text,
    onSurfaceVariant: colors.muted, outline: colors.border, error: colors.error,
    secondary: colors.primaryLight, surfaceVariant: colors.border,
  },
};
