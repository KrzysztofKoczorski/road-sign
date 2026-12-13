import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Chip, Text, TextInput } from 'react-native-paper';
import { AppButton, AppCard } from '../../components/ui';
import { useInventory } from '../demo/InventoryProvider';
import { signs, verificationLabels, type TrafficSignObservation, type VerificationStatus } from '../demo/model';
import { FilterChips } from '../demo/InventoryUI';
import { validateEdit } from './validation';

export function ObservationEditor({observation:o,onClose}:{observation:TrafficSignObservation;onClose:()=>void}){
  const {dispatch,busy}=useInventory();
  const [code,setCode]=useState(o.signCode);
  const [value,setValue]=useState(String(o.value??50));
  const [latitude,setLatitude]=useState(String(o.latitude??''));
  const [longitude,setLongitude]=useState(String(o.longitude??''));
  const [notes,setNotes]=useState(o.notes??'');
  const [status,setStatus]=useState(o.verificationStatus);
  const [error,setError]=useState('');
  async function save(){
    try{
      const changes=validateEdit(code,value,latitude,longitude,notes,status);
      if(await dispatch({type:'edit',id:o.id,changes})){onClose();Alert.alert('Zapisano','Obserwacja została zaktualizowana.');}else setError('Nie zapisano zmian. Spróbuj ponownie.');
    }catch(e){setError(e instanceof Error?e.message:String(e));}
  }
  return <AppCard><Text variant="titleMedium">Edycja obserwacji</Text>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{signs.map(s=><Chip key={s.code} selected={code===s.code} onPress={()=>setCode(s.code)}>{s.code}</Chip>)}</View>
    <Text>{signs.find(s=>s.code===code)?.name}</Text>
    {code==='B-33'&&<TextInput label="Prędkość (km/h)" value={value} onChangeText={setValue} keyboardType="numeric"/>}
    <TextInput label="Szerokość geograficzna" value={latitude} onChangeText={setLatitude} keyboardType="numbers-and-punctuation"/>
    <TextInput label="Długość geograficzna" value={longitude} onChangeText={setLongitude} keyboardType="numbers-and-punctuation"/>
    <TextInput label="Notatki" multiline maxLength={1000} value={notes} onChangeText={setNotes}/>
    <FilterChips options={(Object.keys(verificationLabels) as VerificationStatus[]).map(value=>({value,label:verificationLabels[value]}))} value={status} onChange={v=>{if(v)setStatus(v);}}/>
    <Text>Pewność pozostaje wynikiem pierwotnej detekcji, nie korekty ręcznej.</Text>
    {!!error&&<Text style={{color:'#EF4444'}}>{error}</Text>}
    <AppButton label="Zapisz zmiany" disabled={busy} onPress={()=>void save()}/><AppButton label="Anuluj edycję" secondary disabled={busy} onPress={onClose}/>
  </AppCard>;
}
