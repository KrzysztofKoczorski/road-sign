const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const cache=new Map();
function load(file){
  file=path.resolve(__dirname,'../src',file);
  if(cache.has(file))return cache.get(file);
  const mod={exports:{}};
  cache.set(file,mod.exports);
  const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function('exports','require','module',js)(mod.exports,p=>p.startsWith('.')?load(path.resolve(path.dirname(file),p+'.ts')):require(p),mod);
  return mod.exports;
}
const {schema}=load('data/database/schema.ts');
const {seedState,inventoryReducer,allObservations}=load('features/demo/model.ts');
const {validateEdit}=load('features/inventory/validation.ts');
const {csvCell,inventoryCsv}=load('services/export/csv.ts');
test('real SQLite schema: constraints, unique active session, cascade',()=>{
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON;'+schema);
 const insert=db.prepare("INSERT INTO driving_sessions VALUES (?,?, 'demo','active',?,NULL,0,0,?,?)");
 insert.run('one','A','2026','2026','2026');assert.throws(()=>insert.run('two','B','2026','2026','2026'));
 const add=db.prepare("INSERT INTO traffic_sign_observations (id,session_id,sign_code,sign_name,category,confidence,detected_at,verification_status,source,created_at,updated_at) VALUES (?,?,'A-7','test','warning',0.9,'2026','pending','simulation','2026','2026')");
 add.run('o','one');assert.throws(()=>add.run('bad','missing'));db.exec("DELETE FROM driving_sessions WHERE id='one'");assert.equal(db.prepare('SELECT count(*) AS n FROM traffic_sign_observations').get().n,0);db.close();
});
test('coordinates: empty, comma, zero, range and pair',()=>{
 const e=validateEdit('B-33','60','0','18,5','test','confirmed');assert.equal(e.latitude,0);assert.equal(e.longitude,18.5);assert.equal(e.value,60);
 assert.equal(validateEdit('A-7','','','','','pending').latitude,null);
 for(const args of [['91','1'],['1',''],['abc','1']])assert.throws(()=>validateEdit('A-7','',...args,'','pending'));
 assert.throws(()=>validateEdit('B-33','999','','','','pending'));
});
test('CSV formula injection, escaping, BOM, numeric negative and empty',()=>{
 assert.equal(csvCell(' =1+1'),'"\' =1+1"');assert.equal(csvCell(-12),'"-12"');assert.equal(csvCell(null),'');assert.equal(csvCell('a;"b"\nc'),'"a;""b""\nc"');
 const s=seedState(0);const csv=inventoryCsv(allObservations(s.sessions),s.sessions,()=>false);
 assert.ok(csv.startsWith('\uFEFFobservation_id;'));assert.ok(csv.includes('Gdańsk'));assert.equal(csv.split('\r\n').length,26);
});
test('edit and reset retain live sessions and source',()=>{
 const s=seedState(0);const o=s.sessions[0].observations[0];
 const edited=inventoryReducer(s,{type:'edit',id:o.id,changes:validateEdit('B-33','60','','','test','confirmed')});
 assert.equal(edited.sessions[0].observations[0].source,'simulation');assert.equal(edited.sessions[0].observations[0].corrected,true);
 const live={...s.sessions[0],id:'live',mode:'live',observations:[]};
 const reset=inventoryReducer({...s,sessions:[...s.sessions,live]},{type:'reset',empty:true,now:0});
 assert.deepEqual(reset.sessions,[live]);
});
