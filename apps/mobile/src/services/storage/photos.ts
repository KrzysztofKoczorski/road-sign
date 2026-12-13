import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
const directory=()=>new Directory(Paths.document,'roadsign','observations');
const safe=/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/;
export function photoFile(reference:string) {
  if (!safe.test(reference)) throw new Error('Nieprawidłowa referencja zdjęcia.');
  return new File(directory(),reference);
}
export function photoUri(reference?:string) {
  if (!reference) return undefined;
  try { const file=photoFile(reference);return file.exists?file.uri:undefined; } catch {return undefined;}
}
export function removePhoto(reference:string) {
  const file=photoFile(reference);
  if(file.exists) file.delete();
}
export async function pickPhoto(): Promise<string|undefined> {
  const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:false,quality:1});
  if(result.canceled) return undefined;
  const asset=result.assets[0];
  if(!asset) return undefined;
  const extension=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'} as Record<string,string>)[asset.mimeType??''];
  if(!extension) throw new Error('Wybierz zdjęcie JPEG, PNG lub WebP.');
  const input=new File(asset.uri);
  const size=asset.fileSize??input.size;
  if(!size||size>15*1024*1024) throw new Error('Zdjęcie musi mieć maksymalnie 15 MB.');
  const dir=directory();dir.create({intermediates:true,idempotent:true});
  const reference=Date.now()+'-'+Math.random().toString(36).slice(2)+'.'+extension;
  const target=photoFile(reference);
  try {input.copy(target);return reference;} catch(e) {if(target.exists) target.delete();throw e;}
}

export function saveCapture(uri:string):string {
  const input=new File(uri);
  if(!input.exists||!input.size||input.size>15*1024*1024)throw new Error('Nieprawidłowy rozmiar zdjęcia detekcji');
  directory().create({intermediates:true,idempotent:true});
  const reference=Date.now()+'-'+Math.random().toString(36).slice(2)+'.jpg';
  const target=photoFile(reference);
  try{input.copy(target);return reference;}catch(e){if(target.exists)target.delete();throw e;}
}
