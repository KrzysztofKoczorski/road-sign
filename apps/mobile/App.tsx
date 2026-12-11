import { StatusBar, StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#101827" />
      <Text style={styles.eyebrow}>EDGE AI / ANDROID</Text>
      <Text style={styles.title}>RoadSign Edge Inventory</Text>
      <Text style={styles.description}>
        Środowisko mobilne — szkielet projektu.
      </Text>
      <Text style={styles.note}>
        Detekcja znaków, GPS i zapis lokalny zostaną dodane w kolejnych zadaniach.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 28,
    backgroundColor: '#101827',
  },
  eyebrow: { color: '#80D7B5', fontSize: 13, fontWeight: '700', letterSpacing: 2 },
  title: { color: '#FFFFFF', fontSize: 32, fontWeight: '700', marginTop: 12 },
  description: { color: '#E1E9F2', fontSize: 17, marginTop: 16 },
  note: { color: '#A8B5C6', fontSize: 14, marginTop: 24, lineHeight: 21 },
});
