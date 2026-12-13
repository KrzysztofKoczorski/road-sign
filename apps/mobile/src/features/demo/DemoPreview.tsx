import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import Svg, { Rect, Polygon, Path } from 'react-native-svg';
import { SignGraphic } from './SignGraphic';
import type { TrafficSignObservation } from './model';
import { colors } from '../../theme';
export function DemoPreview({observation}: {observation?: TrafficSignObservation}) {
  return <View style={styles.preview}>
    <Svg width="100%" height="100%" viewBox="0 0 320 180" preserveAspectRatio="none">
      <Rect width="320" height="180" fill="#64748B"/>
      <Polygon points="0,90 50,55 103,90 155,67 210,90 267,52 320,86 320,180 0,180" fill="#36584B"/>
      <Rect y="94" width="320" height="86" fill="#406653"/>
      <Polygon points="142,82 178,82 300,180 20,180" fill="#273549"/>
      <Path d="M160 87 V100 M160 113 V132 M160 147 V180" stroke="#F8FAFC" strokeWidth="3"/>
      <Path d="M142 82 L20 180 M178 82 L300 180" stroke="#CBD5E1" strokeWidth="2"/>
    </Svg>
    <View style={styles.tag}><Text variant="labelSmall" style={{color:colors.warning}}>SYMULACJA · NIE KAMERA</Text></View>
    {observation && <View style={styles.target}><View style={styles.box}><SignGraphic code={observation.signCode} value={observation.value} size={48}/></View><Text variant="labelSmall" style={styles.label}>{observation.signCode} · {Math.round(observation.confidence*100)}%</Text></View>}
  </View>;
}
const styles = StyleSheet.create({
  preview:{height:150,borderRadius:14,overflow:'hidden',position:'relative'},
  tag:{position:'absolute',top:8,left:8,backgroundColor:colors.background,padding:5,borderRadius:4},
  target:{position:'absolute',right:'12%',top:'27%',alignItems:'center'},
  box:{borderColor:colors.primaryLight,borderWidth:2,padding:4},
  label:{backgroundColor:colors.background,color:colors.primaryLight,padding:3}
});
