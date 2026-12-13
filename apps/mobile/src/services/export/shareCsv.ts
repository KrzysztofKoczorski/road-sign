import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';
import type { DrivingSession, TrafficSignObservation } from '../../features/demo/model';
import { photoUri } from '../storage/photos';
import { inventoryCsv } from './csv';
export async function shareCsv(items:TrafficSignObservation[],sessions:DrivingSession[]){
  if(!items.length){Alert.alert('Brak obserwacji','Nie ma rekordów do eksportu.');return;}
  if(!(await Sharing.isAvailableAsync()))throw new Error('Systemowe udostępnianie jest niedostępne.');
  const stamp=new Date().toISOString().replace(/[:.]/g,'-');
  const file=new File(Paths.cache,'roadsign-inventory-'+stamp+'.csv');
  file.create();
  file.write(inventoryCsv(items,sessions,ref=>!!photoUri(ref)));
  await Sharing.shareAsync(file.uri,{mimeType:'text/csv',dialogTitle:'Eksport obserwacji'});
}
export function confirmCsv(items:TrafficSignObservation[],sessions:DrivingSession[]){
  if(!items.length){Alert.alert('Brak obserwacji','Nie ma rekordów do eksportu.');return;}
  Alert.alert('Eksport CSV','Liczba rekordów: '+items.length,[{text:'Anuluj',style:'cancel'},{text:'Eksportuj',onPress:()=>{void shareCsv(items,sessions).catch(e=>Alert.alert('Błąd eksportu',String(e)));}}]);
}
