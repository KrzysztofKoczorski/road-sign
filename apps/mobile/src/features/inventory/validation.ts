import { signs, type ObservationEdit, type VerificationStatus } from '../demo/model';
function coordinate(raw:string,max:number):number|null{
  const value=raw.trim().replace(',','.');
  if(!value)return null;
  if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value))throw new Error('Podaj poprawne współrzędne.');
  const number=Number(value);
  if(!Number.isFinite(number)||Math.abs(number)>max)throw new Error('Współrzędne poza zakresem.');
  return number;
}
export function validateEdit(code:string,value:string,latitude:string,longitude:string,notes:string,status:VerificationStatus):ObservationEdit{
  const sign=signs.find(s=>s.code===code);
  if(!sign)throw new Error('Wybierz znak z katalogu.');
  const lat=coordinate(latitude,90),lon=coordinate(longitude,180);
  if((lat===null)!==(lon===null))throw new Error('Podaj obie współrzędne albo żadną.');
  if(notes.length>1000)throw new Error('Notatka może mieć maksymalnie 1000 znaków.');
  const speed=sign.code==='B-33'?Number(value.trim()):undefined;
  if(speed!==undefined&&(!Number.isInteger(speed)||speed<5||speed>140||speed%5!==0))throw new Error('Podaj prędkość od 5 do 140 km/h, wielokrotność 5.');
  return {signCode:sign.code,signName:speed===undefined?sign.name:'Ograniczenie prędkości do '+speed+' km/h',category:sign.category,value:speed,latitude:lat,longitude:lon,notes:notes.trim(),verificationStatus:status};
}
