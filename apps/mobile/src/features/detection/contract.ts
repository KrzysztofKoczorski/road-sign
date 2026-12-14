import type { BoundingBox, SignDefinition } from '../demo/model';
export interface ModelClass extends SignDefinition { id:number }
export interface ModelManifest {
  schemaVersion:1; name:string; version:string; format:'onnx'; runtime:'onnxruntime-react-native'; sizeBytes:number; license:string;
  input:{name:string;width:number;height:number;layout:'NCHW'|'NHWC';dtype:'float32';color:'RGB';normalization:'zero-one'|'zero-255';resize:'stretch'};
  output:{name:string;format:'xyxy-score-class';coordinates:'pixels'|'normalized';nms:boolean};
  confidenceThreshold:number;iouThreshold:number;classes:ModelClass[];
}
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const str=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const prob=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1;
const dim=(x:unknown):x is number=>typeof x==='number'&&Number.isInteger(x)&&x>=32&&x<=640;
export function validateManifest(x:unknown):ModelManifest{
  if(!obj(x)||x.schemaVersion!==1||!str(x.name)||!str(x.version)||x.format!=='onnx'||x.runtime!=='onnxruntime-react-native'||typeof x.sizeBytes!=='number'||!Number.isInteger(x.sizeBytes)||x.sizeBytes<=0||!str(x.license)||!obj(x.input)||!obj(x.output)||!prob(x.confidenceThreshold)||!prob(x.iouThreshold)||!Array.isArray(x.classes)||!x.classes.length)throw Error('Niekompatybilny manifest modelu');
  const i=x.input,o=x.output;
  if(!str(i.name)||!dim(i.width)||!dim(i.height)||!['NCHW','NHWC'].includes(String(i.layout))||i.dtype!=='float32'||i.color!=='RGB'||!['zero-one','zero-255'].includes(String(i.normalization))||i.resize!=='stretch'||!str(o.name)||o.format!=='xyxy-score-class'||!['pixels','normalized'].includes(String(o.coordinates))||typeof o.nms!=='boolean')throw Error('Nieobsługiwany format tensora lub preprocessing');
  const ids=new Set<number>();
  for(const c of x.classes){
    if(!obj(c)||typeof c.id!=='number'||!Number.isInteger(c.id)||c.id<0||ids.has(c.id)||!str(c.code)||!str(c.name)||!['warning','prohibition','mandatory','information'].includes(String(c.category))||(c.value!==undefined&&(typeof c.value!=='number'||!Number.isFinite(c.value))))throw Error('Nieprawidłowe mapowanie klas');
    ids.add(c.id);
  }
  return x as unknown as ModelManifest;
}
export interface Detection { sign:ModelClass; confidence:number; box:BoundingBox }
export function iou(a:BoundingBox,b:BoundingBox){
  const area=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
  return area/(a.width*a.height+b.width*b.height-area||1);
}
export function preprocessRgba(rgba:Uint8Array,m:ModelManifest){
  const {width,height,layout,normalization}=m.input,n=width*height;
  if(rgba.length!==4*n)throw Error('Niepoprawny rozmiar RGB');
  const data=new Float32Array(n*3), scale=normalization==='zero-one'?255:1;
  for(let i=0;i<n;i++)for(let c=0;c<3;c++)data[layout==='NCHW'?c*n+i:i*3+c]=rgba[i*4+c]!/scale;
  return {data,dims:layout==='NCHW'?[1,3,height,width]:[1,height,width,3]};
}
export function decodeDetections(data:ArrayLike<number>,dims:readonly number[],m:ModelManifest):Detection[]{
  if(!((dims.length===2&&dims[1]===6)||(dims.length===3&&dims[0]===1&&dims[2]===6))||dims.reduce((a,b)=>a*b,1)!==data.length)throw Error('Nieobsługiwany tensor wyjściowy');
  const result:Detection[]=[];
  const sx=m.output.coordinates==='pixels'?m.input.width:1,sy=m.output.coordinates==='pixels'?m.input.height:1;
  const clamp=(v:number)=>Math.max(0,Math.min(1,v));
  for(let j=0;j<data.length;j+=6){
    const row=Array.from({length:6},(_,k)=>data[j+k]!);
    const [x1,y1,x2,y2,confidence,id]=row as [number,number,number,number,number,number];
    if(!row.every(Number.isFinite)||!prob(confidence)||confidence<m.confidenceThreshold||!Number.isInteger(id))continue;
    const sign=m.classes.find(c=>c.id===id);if(!sign)continue;
    const x=clamp(x1/sx),y=clamp(y1/sy),width=clamp(x2/sx)-x,height=clamp(y2/sy)-y;
    if(width<=0||height<=0)continue;
    result.push({sign,confidence,box:{x,y,width,height}});
  }
  result.sort((a,b)=>b.confidence-a.confidence);
  if(m.output.nms)return result;
  const kept:Detection[]=[];
  for(const d of result)if(!kept.some(k=>k.sign.id===d.sign.id&&iou(k.box,d.box)>m.iouThreshold))kept.push(d);
  return kept;
}
interface Track { id:number; detection:Detection; last:number; hits:number; saved:boolean }
export class Deduplicator {
  private tracks:Track[]=[];private next=1;
  update(detections:Detection[],now:number){
    this.tracks=this.tracks.filter(t=>now-t.last<=4000);
    const used=new Set<number>(),accepted:{trackId:number;detection:Detection}[]=[];
    for(const detection of detections){
      let t=this.tracks.filter(t=>!used.has(t.id)&&t.detection.sign.id===detection.sign.id&&iou(t.detection.box,detection.box)>.2).sort((a,b)=>iou(b.detection.box,detection.box)-iou(a.detection.box,detection.box))[0];
      if(!t){t={id:this.next++,detection,last:now,hits:0,saved:false};this.tracks.push(t);}
      if(now-t.last>2500)t.hits=0;
      t.detection=detection;t.last=now;t.hits++;used.add(t.id);
      if(t.hits>=2&&!t.saved)accepted.push({trackId:t.id,detection});
    }
    return accepted;
  }
  markSaved(id:number){const t=this.tracks.find(t=>t.id===id);if(t)t.saved=true;}
}
