import { useEffect, useRef, useState, type RefObject } from 'react';
import { AppState, Image, View } from 'react-native';
import type { CameraView } from 'expo-camera';
import { File } from 'expo-file-system';
import { Text } from 'react-native-paper';
import Svg,{Rect,Text as SvgText} from 'react-native-svg';
import { StatusIndicator } from '../../components/ui';
import { useInventory } from '../demo/InventoryProvider';
import type { DrivingSession, TrafficSignObservation } from '../demo/model';
import { OnnxDetector } from '../../services/inference/onnx';
import { removePhoto, saveCapture } from '../../services/storage/photos';
import { Deduplicator, type Detection } from '../detection/contract';
import { gpsStatus, type GpsFix } from './gps';
type Preview={uri:string;width:number;height:number;detections:Detection[]};
function cleanup(uri?:string){if(uri)try{const file=new File(uri);if(file.exists)file.delete();}catch(e){console.warn('Capture cleanup',e);}}
export function DetectionCapture({camera,enabled,session,fix}:{camera:RefObject<CameraView|null>;enabled:boolean;session:DrivingSession;fix:RefObject<GpsFix|null>}){
  const {dispatch}=useInventory();
  const [status,setStatus]=useState('AI: wstrzymane');
  const [preview,setPreview]=useState<Preview|null>(null);
  const [metrics,setMetrics]=useState('');
  const [error,setError]=useState(false);
  const prior=useRef<string|undefined>(undefined);
  const inFlight=useRef<Promise<void>>(Promise.resolve());
  useEffect(()=>{
    setPreview(null);setMetrics('');setError(false);
    if(!enabled){setStatus('AI: wstrzymane');return;}
    let stopped=false;let detector:OnnxDetector|undefined;let timer:ReturnType<typeof setTimeout>|undefined;
    const tracker=new Deduplicator();
    let frames=0,allDetections=0,allSaved=0,inferTotal=0;
    const valid=()=>!stopped&&AppState.currentState==='active';
    const run=async()=>{
      if(!valid()||!detector||!camera.current)return;
      const model=detector;let uri:string|undefined;
      const start=Date.now(),position=fix.current;
      try{
        const shot=await camera.current.takePictureAsync({quality:.65,skipProcessing:false});
        if(!shot)return;
        uri=shot.uri;if(!valid())return;
        const result=await model.detect(uri);if(!valid())return;
        const detectedAt=new Date(start).toISOString(),gps=gpsStatus(position,start);
        let saved=0,photoFailures=0;
        for(const candidate of tracker.update(result.detections,start)){
          if(!valid())break;
          const d=candidate.detection;
          let reference:string|undefined;
          try{reference=saveCapture(uri);}catch(e){photoFailures++;console.warn('Photo capture',e);}
          const o:TrafficSignObservation={id:session.id+'-edge-'+start+'-'+candidate.trackId+'-'+Math.random().toString(36).slice(2),sessionId:session.id,signCode:d.sign.code,signName:d.sign.name,category:d.sign.category,value:d.sign.value,confidence:d.confidence,detectedAt,createdAt:detectedAt,updatedAt:detectedAt,source:'edge-ai',verificationStatus:'pending',latitude:gps==='ready'?position!.latitude:null,longitude:gps==='ready'?position!.longitude:null,gpsStatus:gps,gpsAccuracyMeters:position?.accuracy!=null&&Number.isFinite(position.accuracy)&&position.accuracy>=0?position.accuracy:undefined,gpsTimestamp:position&&Number.isFinite(position.timestamp)?new Date(position.timestamp).toISOString():undefined,modelVersion:model.manifest.version,modelClassId:d.sign.id,boundingBox:d.box,imageReference:reference,imageSource:reference?'camera':undefined};
          if(await dispatch({type:'live-observation',id:session.id,observation:o,now:Date.now()},valid)){tracker.markSaved(candidate.trackId);saved++;}
          else if(reference)try{removePhoto(reference);}catch(e){console.warn('Photo rollback',e);}
        }
        if(!valid())return;
        const old=prior.current;prior.current=uri;
        setPreview({uri,width:shot.width,height:shot.height,detections:result.detections});uri=undefined;cleanup(old);
        frames++;allDetections+=result.detections.length;allSaved+=saved;inferTotal+=result.inferMs;
        setMetrics('Ostatnia klatka: pre '+result.preMs+' ms · AI '+result.inferMs+' ms · post '+result.postMs+' ms · cykl '+(Date.now()-start)+' ms\\nOd uruchomienia inferencji: '+frames+' klatek · średnia AI '+(inferTotal/frames).toFixed(1)+' ms · detekcje '+allDetections+' · zapisane '+allSaved+(photoFailures?' · ostatnie błędy zdjęć '+photoFailures:''));
      }catch(e){if(valid()){setError(true);setStatus('AI: '+(e instanceof Error?e.message:'Błąd inferencji'));setPreview(null);stopped=true;}}
      finally{cleanup(uri);if(valid())timer=setTimeout(schedule,1000);}
    };
    const schedule=()=>{inFlight.current=inFlight.current.then(run).catch(e=>console.warn('Inference',e));};
    const initialization=inFlight.current.then(async()=>{
      if(!valid())return;
      setStatus('AI: inicjalizacja');
      try{detector=await OnnxDetector.load();if(!valid())return;setStatus('AI: '+detector.manifest.name+' '+detector.manifest.version);timer=setTimeout(schedule,0);}
      catch(e){if(valid()){setError(true);setStatus('AI: '+(e instanceof Error?e.message:'Błąd inicjalizacji'));}}
    });
    inFlight.current=initialization;
    return ()=>{stopped=true;if(timer)clearTimeout(timer);const last=prior.current;prior.current=undefined;cleanup(last);inFlight.current=inFlight.current.then(async()=>{try{await detector?.release();}catch(e){console.warn('Model release',e);}});};
  },[enabled,camera,dispatch,session.id,fix]);
  return <View style={{gap:6}}>
    <StatusIndicator label={status} tone={error?'warning':enabled&&metrics?'success':'warning'}/>
    {metrics?<Text>{metrics}</Text>:null}
    {enabled&&preview&&preview.detections.length>0&&<><Text>Ostatnia przetworzona klatka (nie obraz na żywo)</Text>
      <View style={{width:'100%',aspectRatio:preview.width/preview.height,position:'relative',overflow:'hidden'}}>
        <Image source={{uri:preview.uri}} style={{width:'100%',height:'100%'}} resizeMode="stretch"/>
        <Svg style={{position:'absolute',top:0,left:0}} width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="none">
          {preview.detections.map((d,i)=><ReactBox key={i} detection={d}/>)}
        </Svg>
      </View></>}
  </View>;
}
function ReactBox({detection:d}:{detection:Detection}){
  return <><Rect x={d.box.x*1000} y={d.box.y*1000} width={d.box.width*1000} height={d.box.height*1000} stroke="#34D399" strokeWidth={4} fill="none"/><SvgText x={d.box.x*1000} y={Math.max(20,d.box.y*1000-5)} fill="#34D399" fontSize={25}>{d.sign.code+' '+Math.round(d.confidence*100)+'%'}</SvgText></>;
}
