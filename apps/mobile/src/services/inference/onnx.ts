import { File, Paths } from 'expo-file-system';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'jpeg-js';
import { validateManifest, preprocessRgba, decodeDetections } from '../../features/detection/contract';
import type { ModelManifest } from '../../features/detection/contract';
import type { InferenceSession } from 'onnxruntime-react-native';
const files=()=>({manifest:new File(Paths.document,'roadsign','model-manifest.json'),model:new File(Paths.document,'roadsign','model.onnx')});
export async function inspectModel():Promise<{manifest:ModelManifest|null;status:string}>{
  try{
    const {manifest,model}=files();
    if(!manifest.exists||!model.exists)return {manifest:null,status:'Brak modelu lub manifestu'};
    const parsed=validateManifest(JSON.parse(await manifest.text()));
    if(model.size!==parsed.sizeBytes)throw Error('Rozmiar modelu niezgodny z manifestem');
    return {manifest:parsed,status:'Artefakt dostępny; runtime wymaga inicjalizacji'};
  }catch(e){return {manifest:null,status:e instanceof Error?e.message:'Błąd manifestu'};}
}
export class OnnxDetector {
  constructor(public manifest:ModelManifest,private session:InferenceSession,private ort:typeof import('onnxruntime-react-native')){}
  static async load(){
    const {manifest,status}=await inspectModel();if(!manifest)throw Error(status);
    const ort=await import('onnxruntime-react-native');
    const session=await ort.InferenceSession.create(files().model.uri);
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
