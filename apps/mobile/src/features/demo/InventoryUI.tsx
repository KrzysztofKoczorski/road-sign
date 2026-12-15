import { View, StyleSheet } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import { ListItem, StatusIndicator } from '../../components/ui';
import { colors } from '../../theme';
import { useInventory } from './InventoryProvider';
import { syncLabel } from '../sync/useSync';
import { SignGraphic } from './SignGraphic';
import { categories, formatDate, formatDistance, formatDuration, sessionLabels, verificationLabels, type DrivingSession, type TrafficSignObservation } from './model';
export function FilterChips<T extends string>({options, value, onChange}: {options: {value:T; label:string}[]; value:T | undefined; onChange:(value:T | undefined)=>void}) {
  return <View style={styles.chips}><Chip selected={value === undefined} onPress={()=>onChange(undefined)}>Wszystkie</Chip>{options.map(o=><Chip key={o.value} selected={value===o.value} onPress={()=>onChange(value===o.value?undefined:o.value)}>{o.label}</Chip>)}</View>;
}
export function VerificationIndicator({observation}: {observation: TrafficSignObservation}) {
  return <StatusIndicator label={verificationLabels[observation.verificationStatus]} tone={observation.verificationStatus==='confirmed'?'success':observation.verificationStatus==='rejected'?'error':'warning'}/>;
}
export function ObservationRow({observation:o,onPress}: {observation:TrafficSignObservation;onPress:()=>void}) {
  const {sync}=useInventory();
  return <View style={styles.item}><ListItem title={o.signCode+' · '+o.signName} subtitle={categories[o.category]+' · '+Math.round(o.confidence*100)+'% · '+(o.source==='simulation'?'DEMO':'EDGE AI')+(o.source==='edge-ai'?' · GPS '+(o.gpsStatus==='ready'?'OK':o.gpsStatus??'—'):'')+(o.imageReference?' · zdjęcie':'')+'\n'+formatDate(o.detectedAt)} icon={<SignGraphic code={o.signCode} value={o.value} size={48}/>} onPress={onPress}/><VerificationIndicator observation={o}/><StatusIndicator label={syncLabel(sync.jobs.filter(j=>j.entity_id===o.id&&j.kind!=='session'))}/></View>;
}
export function SessionRow({session:s,onPress}: {session:DrivingSession;onPress:()=>void}) {
  const {sync}=useInventory();
  return <View style={styles.item}><ListItem title={s.name} subtitle={formatDate(s.startedAt)+'\n'+formatDuration(s.duration)+' · '+formatDistance(s.distance)+' · '+s.observations.length+' obs. · '+(s.mode==='demo'?'DEMO':'LIVE')} onPress={onPress}/><StatusIndicator label={sessionLabels[s.status]} tone={s.status==='completed'?'success':s.status==='cancelled'?'error':'warning'}/><StatusIndicator label={syncLabel(sync.jobs.filter(j=>j.session_id===s.id))}/></View>;
}
export function Metric({label,value}: {label:string;value:string}) {
  return <View style={styles.metric}><Text variant="labelMedium" style={{color:colors.muted}}>{label}</Text><Text variant="titleLarge" style={{fontWeight:'700',color:colors.text}}>{value}</Text></View>;
}
const styles=StyleSheet.create({chips:{flexDirection:'row',flexWrap:'wrap',gap:6},item:{borderBottomWidth:StyleSheet.hairlineWidth,borderColor:colors.border,paddingBottom:10,gap:4},metric:{flexGrow:1,flexBasis:90,gap:4,padding:8}});
