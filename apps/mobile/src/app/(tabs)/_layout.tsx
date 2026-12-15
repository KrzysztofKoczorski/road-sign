import { Tabs } from 'expo-router';
import { House, Route, ClipboardList, MapPin } from 'lucide-react-native';
import { colors } from '../../theme';

export default function TabLayout() {
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.primaryLight, tabBarInactiveTintColor: colors.muted, tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border }, sceneStyle: { backgroundColor: colors.background } }}>
    <Tabs.Screen name="index" options={{ title: 'Start', tabBarIcon: ({ color, size }) => <House color={color} size={size} /> }} />
    <Tabs.Screen name="sessions" options={{ title: 'Przejazdy', tabBarIcon: ({ color, size }) => <Route color={color} size={size} /> }} />
    <Tabs.Screen name="inventory" options={{ title: 'Rejestr', tabBarIcon: ({ color, size }) => <ClipboardList color={color} size={size} /> }} />
    <Tabs.Screen name="map" options={{ title: 'Mapa', tabBarIcon: ({ color, size }) => <MapPin color={color} size={size} /> }} />
  </Tabs>;
}
