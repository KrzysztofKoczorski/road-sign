import { Directory, File, Paths } from 'expo-file-system';
import { copyAsync } from 'expo-file-system/legacy';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'jpeg-js';
import { validateManifest, preprocessRgba, decodeDetections } from '../../features/detection/contract';
import type { ModelManifest } from '../../features/detection/contract';
import type { InferenceSession } from 'onnxruntime-react-native';
const legacyDirectory=()=>new Directory(Paths.document,'roadsign');
const installations=()=>new Directory(legacyDirectory(),'models');
const pair=(directory:Directory)=>({manifest:new File(directory,'model-manifest.json'),model:new File(directory,'model.onnx')});
const slotName=/^model-\d{13}-[a-z0-9]+$/;
let installing=false;
function installedSlots(){
  const directory=installations();
  if(!directory.exists)return [];
  return directory.list().filter((entry):entry is Directory=>entry instanceof Directory&&slotName.test(entry.name)&&new File(entry,'ready').exists).sort((a,b)=>b.name.localeCompare(a.name));
}
function selectedFiles(){
  return pair(installedSlots()[0]??legacyDirectory());
}
async function inspectFiles(files:ReturnType<typeof pair>){
  if(!files.manifest.exists||!files.model.exists)throw Error('Brak modelu lub manifestu');
  if(files.manifest.size>1024*1024)throw Error('Manifest przekracza 1 MB');
  const manifest=validateManifest(JSON.parse(await files.manifest.text()));
  if(files.model.size!==manifest.sizeBytes)throw Error('Rozmiar modelu niezgodny z manifestem');
  return manifest;
}
export async function inspectModel():Promise<{manifest:ModelManifest|null;status:string}>{
  try{
    if(installing)return {manifest:null,status:'Instalacja modelu w toku'};
    const manifest=await inspectFiles(selectedFiles());
    return {manifest,status:'Artefakt dostępny; runtime wymaga inicjalizacji'};
  }catch(e){return {manifest:null,status:e instanceof Error?e.message:'Błąd manifestu'};}
}
async function pickFile(){
  const picked=await File.pickFileAsync(undefined,'*/*');
  if(Array.isArray(picked))throw Error('Wybierz pojedynczy plik');
  return picked;
}
// A new slot becomes visible only after both files are copied and validated.
// Interrupted installs do not replace the previous model or affect observation storage.
export async function installLocalModel(onStep:(message:string)=>void){
  if(installing)throw Error('Instalacja jest już w toku');
  installing=true;
  let stage:Directory|undefined;
  try{
    const directory=installations();
    onStep('Wybierz model-manifest.json');
    const manifestInput=await pickFile();
    if(manifestInput.size>1024*1024)throw Error('Manifest przekracza 1 MB');
    directory.create({intermediates:true,idempotent:true});
    for(const entry of directory.list()){
      if(entry instanceof Directory&&slotName.test(entry.name)&&!new File(entry,'ready').exists){try{entry.delete();}catch{}}
    }
    stage=new Directory(directory,'model-'+Date.now()+'-'+Math.random().toString(36).slice(2));
    stage.create();
    const files=pair(stage);
    await copyAsync({from:manifestInput.uri,to:files.manifest.uri});
    if(files.manifest.size>1024*1024)throw Error('Manifest przekracza 1 MB');
    const manifest=validateManifest(JSON.parse(await files.manifest.text()));
    onStep('Wybierz odpowiadający plik model.onnx');
    const modelInput=await pickFile();
    if(modelInput.size>0&&modelInput.size!==manifest.sizeBytes)throw Error('Rozmiar modelu niezgodny z manifestem');
    if(Paths.availableDiskSpace<manifest.sizeBytes)throw Error('Za mało wolnego miejsca na model');
    onStep('Kopiowanie i sprawdzanie modelu…');
    await copyAsync({from:modelInput.uri,to:files.model.uri});
    await inspectFiles(files);
    new File(stage,'ready').create();
    stage=undefined;
    try{for(const old of installedSlots().slice(2)){try{old.delete();}catch{}}}catch{}
    return manifest;
  }finally{
    try{if(stage?.exists)stage.delete();}catch{}
    installing=false;
  }
}
export function rollbackLocalModel(){
  if(installing)throw Error('Instalacja jest w toku');
  const slots=installedSlots();
  if(slots.length<2)throw Error('Brak poprzedniej lokalnie zainstalowanej wersji');
  const latest=slots[0]!;
  // Retire the ready marker first; a partial cleanup cannot select the retired model.
  new File(latest,'ready').delete();
  try{latest.delete();}catch{}
}
export function canRollbackModel(){
  try{return !installing&&installedSlots().length>1;}catch{return false;}
}
export class OnnxDetector {
  constructor(public manifest:ModelManifest,private session:InferenceSession,private ort:typeof import('onnxruntime-react-native')){}
  static async load(){
    if(installing)throw Error('Instalacja modelu w toku');
    const files=selectedFiles();const manifest=await inspectFiles(files);
    const ort=await import('onnxruntime-react-native');
    const session=await ort.InferenceSession.create(files.model.uri);
    if(session.inputNames.length!==1||!session.inputNames.includes(manifest.input.name)||!session.outputNames.includes(manifest.output.name)){
      await session.release();throw Error('Nazwy tensorów niezgodne z manifestem');
    }
    return new OnnxDetector(manifest,session,ort);
  }
  async detect(uri:string){
    const start=Date.now();
    const resized=await manipulateAsync(uri,[{resize:{width:this.manifest.input.width,height:this.manifest.input.height}}],{compress:1,format:SaveFormat.JPEG});
    try{
      const jpeg=decode(await new File(resized.uri).bytes(),{useTArray:true});
      if(jpeg.width!==this.manifest.input.width||jpeg.height!==this.manifest.input.height)throw Error('Niepoprawne wymiary klatki');
      const input=preprocessRgba(jpeg.data,this.manifest);
      const pre=Date.now();
      const tensor=new this.ort.Tensor('float32',input.data,input.dims);
      const output=await this.session.run({[this.manifest.input.name]:tensor});
      const infer=Date.now(),result=output[this.manifest.output.name];
      if(!result||result.type!=='float32'||!(result.data instanceof Float32Array))throw Error('Nieobsługiwany typ wyjścia');
      const detections=decodeDetections(result.data,result.dims,this.manifest);
      return {detections,preMs:pre-start,inferMs:infer-pre,postMs:Date.now()-infer};
    }finally{if(resized.uri!==uri){try{new File(resized.uri).delete();}catch{}}}
  }
  async release(){await this.session.release();}
}
