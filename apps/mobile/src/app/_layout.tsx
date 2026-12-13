import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors, theme } from '../theme';

export default function RootLayout() {
  return <SafeAreaProvider><PaperProvider theme={theme}><StatusBar style="light" />
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
  </PaperProvider></SafeAreaProvider>;
}
