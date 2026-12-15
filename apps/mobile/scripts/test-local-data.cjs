const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const cache=new Map();
// Adapter runs actual SQLite SQL on Node, not Expo's native bridge.
let nativeDb;
function openTestDb(){
 const sql=new DatabaseSync(':memory:');
 nativeDb={
  execAsync:async q=>sql.exec(q),
  getFirstAsync:async(q,...p)=>sql.prepare(q).get(...p)??null,
  getAllAsync:async(q,...p)=>sql.prepare(q).all(...p),
  runAsync:async(q,...p)=>sql.prepare(q).run(...p),
  withTransactionAsync:async f=>{sql.exec('BEGIN');try{await f();sql.exec('COMMIT');}catch(e){sql.exec('ROLLBACK');throw e;}},
  closeAsync:async()=>sql.close()
 };
 return nativeDb;
}
function load(file){
  file=path.resolve(__dirname,'../src',file);
  if(cache.has(file))return cache.get(file);
  const mod={exports:{}};
  cache.set(file,mod.exports);
  const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function('exports','require','module',js)(mod.exports,p=>p.startsWith('.')?load(path.resolve(path.dirname(file),p+'.ts')):p==='expo-sqlite'?{openDatabaseAsync:async()=>nativeDb??openTestDb()}:require(p),mod);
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

test('database lifecycle: migrations, seeds once, persistence, recovery, reset',async()=>{
 const {initializeInventory,persistInventory,loadInventory}=load('data/database/database.ts');
 const {migrate}=load('data/database/migrations.ts');
 const {db,state}=await initializeInventory();
 await migrate(db);assert.equal((await db.getFirstAsync('PRAGMA user_version')).user_version,3);
 assert.equal(state.sessions.length,3);assert.equal(allObservations(state.sessions).length,24);
 let next=inventoryReducer(state,{type:'start',name:'Test',now:Date.now()});await persistInventory(db,state,next,false);
 for(let i=0;i<5;i++){
   const tick=inventoryReducer(next,{type:'tick',now:Date.now()+i});await persistInventory(db,next,tick,false);next=tick;
 }
 let loaded=await loadInventory(db);assert.equal(loaded.sessions.find(s=>s.status==='active').observations.length,1);
 loaded=(await initializeInventory()).state;const paused=loaded.sessions.find(s=>s.status==='paused');assert.ok(paused);assert.equal(paused.duration,5);
 const ended=inventoryReducer(loaded,{type:'finish',id:paused.id,now:Date.now()});await persistInventory(db,loaded,ended,false);
 const observation=ended.sessions.find(s=>s.id===paused.id).observations[0];
 const verified=inventoryReducer(ended,{type:'verify',id:observation.id,status:'confirmed'});await persistInventory(db,ended,verified,false);
 assert.equal((await loadInventory(db)).sessions.find(s=>s.id===paused.id).observations[0].verificationStatus,'confirmed');
 const reset=inventoryReducer(verified,{type:'reset',empty:true,now:Date.now()});await persistInventory(db,verified,reset,true);
 assert.equal((await initializeInventory()).state.sessions.length,0);
 await db.closeAsync();nativeDb=undefined;
});

test('migration v1 -> v3 preserves legacy rows',async()=>{
 const {migrate}=load('data/database/migrations.ts');
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON;'+schema+'PRAGMA user_version=1;');
 sql.prepare("INSERT INTO driving_sessions VALUES (?,?, 'demo','completed',?,NULL,0,0,?,?)").run('old','A','2026','2026','2026');
 sql.prepare("INSERT INTO traffic_sign_observations (id,session_id,sign_code,sign_name,category,confidence,detected_at,verification_status,source,created_at,updated_at) VALUES ('old-o','old','A-7','test','warning',0.9,'2026','pending','simulation','2026','2026')").run();
 const adapter={execAsync:async q=>sql.exec(q),getFirstAsync:async q=>sql.prepare(q).get(),withTransactionAsync:async f=>{sql.exec('BEGIN');try{await f();sql.exec('COMMIT');}catch(e){sql.exec('ROLLBACK');throw e;}}};
 await migrate(adapter);
 const row=sql.prepare("SELECT source,model_version,gps_status FROM traffic_sign_observations WHERE id='old-o'").get();
 assert.equal(row.source,'simulation');assert.equal(row.model_version,null);assert.equal(row.gps_status,null);assert.equal(sql.prepare('PRAGMA user_version').get().user_version,3);sql.close();
});
test('LIVE observation persistence with real SQL and rejection after pause (synthetic fixture)',async()=>{
 const {initializeInventory,persistInventory,loadInventory}=load('data/database/database.ts');
 const {db,state}=await initializeInventory();
 const active=inventoryReducer(state,{type:'start',mode:'live',name:'test',now:Date.now()});
 await persistInventory(db,state,active,false);
 const s=active.sessions[0],now=new Date().toISOString();
 const o={id:'fixture',sessionId:s.id,signCode:'A-7',signName:'test fixture',category:'warning',confidence:.8,source:'edge-ai',detectedAt:now,createdAt:now,updatedAt:now,latitude:null,longitude:null,gpsStatus:'missing',modelVersion:'fixture',modelClassId:0,boundingBox:{x:.1,y:.1,width:.2,height:.3},verificationStatus:'pending'};
 const action={type:'live-observation',id:s.id,observation:o,now:Date.now()};
 const saved=inventoryReducer(active,action);assert.notEqual(saved,active);
 assert.equal(inventoryReducer(saved,action),saved);
 await persistInventory(db,active,saved,false);
 const loaded=await loadInventory(db),record=loaded.sessions.find(x=>x.id===s.id).observations[0];
 assert.equal(record.modelVersion,'fixture');assert.equal(record.gpsStatus,'missing');assert.deepEqual(record.boundingBox,o.boundingBox);
 const paused=inventoryReducer(saved,{type:'pause',id:s.id,now:Date.now()});
 assert.equal(inventoryReducer(paused,{...action,observation:{...o,id:'late'}}),paused);
 await db.closeAsync();nativeDb=undefined;
});

test('sync outbox: atomic LIVE completion, dependencies, revision-safe acknowledgement and DEMO reset',async()=>{
 const {initializeInventory,persistInventory}=load('data/database/database.ts');
 const {getJobs,claimJob,completeJob,recoverJobs,getMetadata,failJob,retryJobs}=load('data/repositories/syncRepository.ts');
 const {db,state}=await initializeInventory();
 const installation=await getMetadata(db,'installation_id');assert.match(installation,/^[0-9a-f-]{36}$/);
 const active=inventoryReducer(state,{type:'start',mode:'live',name:'test',now:Date.now()});
 await persistInventory(db,state,active,false);
 assert.equal((await getJobs(db)).length,0);
 const s=active.sessions[0],now=new Date().toISOString();
 const o={id:'fixture',sessionId:s.id,signCode:'A-7',signName:'test fixture',category:'warning',confidence:.8,source:'edge-ai',detectedAt:now,createdAt:now,updatedAt:now,latitude:null,longitude:null,gpsStatus:'missing',modelVersion:'fixture',modelClassId:0,boundingBox:{x:.1,y:.1,width:.2,height:.3},verificationStatus:'pending'};
 const saved=inventoryReducer(active,{type:'live-observation',id:s.id,observation:o,now:Date.now()});
 await persistInventory(db,active,saved,false);
 const ended=inventoryReducer(saved,{type:'finish',id:s.id,now:Date.now()});
 await persistInventory(db,saved,ended,false);
 assert.equal((await getJobs(db)).length,3);
 let job=await claimJob(db);assert.equal(job.kind,'session');assert.equal(await claimJob(db),null);
 await recoverJobs(db);job=await claimJob(db);await completeJob(db,job);
 const first=await claimJob(db);assert.equal(first.kind,'observation');
 const edited=inventoryReducer(ended,{type:'verify',id:o.id,status:'confirmed'});
 await persistInventory(db,ended,edited,false);
 await completeJob(db,first);
 const second=await claimJob(db);assert.equal(second.kind,'observation');assert.equal(second.revision,2);
 await completeJob(db,second);let image=await claimJob(db);assert.equal(image.kind,'image');assert.equal(image.revision,2);
 await failJob(db,image,'fixture network failure',Date.now()+60000);
 assert.equal(await claimJob(db),null);
 await retryJobs(db);image=await claimJob(db);assert.equal(image.revision,2);
 await failJob(db,image,'fixture permanent failure');assert.equal(await claimJob(db),null);
 await retryJobs(db);image=await claimJob(db);await completeJob(db,image);
 const reset=inventoryReducer(edited,{type:'reset',empty:true,now:Date.now()});
 await persistInventory(db,edited,reset,true);assert.equal((await getJobs(db)).length,3);
 assert.ok((await getJobs(db)).every(j=>j.status==='synced'));
 assert.equal((await initializeInventory()).state.sessions.length,1);
 assert.equal(await getMetadata(db,'installation_id'),installation);
 await db.closeAsync();nativeDb=undefined;
});

test('migration v2 -> v3 preserves LIVE metadata and local image reference',async()=>{
 const {migration2}=load('data/database/schema.ts');
 const {migrate}=load('data/database/migrations.ts');
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON;'+schema+migration2+'PRAGMA user_version=2;');
 sql.prepare("INSERT INTO driving_sessions VALUES (?,?, 'live','completed',?,NULL,0,0,?,?)").run('old','A','2026','2026','2026');
 sql.prepare("INSERT INTO traffic_sign_observations (id,session_id,sign_code,sign_name,category,confidence,detected_at,verification_status,source,created_at,updated_at,model_version,image_reference) VALUES ('old-o','old','A-7','test fixture','warning',0.9,'2026','pending','edge-ai','2026','2026','fixture','local.jpg')").run();
 const adapter={execAsync:async q=>sql.exec(q),getFirstAsync:async q=>sql.prepare(q).get(),withTransactionAsync:async f=>{sql.exec('BEGIN');try{await f();sql.exec('COMMIT');}catch(e){sql.exec('ROLLBACK');throw e;}}};
 await migrate(adapter);
 const row=sql.prepare("SELECT source,model_version,image_reference FROM traffic_sign_observations WHERE id='old-o'").get();
 assert.equal(row.source,'edge-ai');assert.equal(row.model_version,'fixture');assert.equal(row.image_reference,'local.jpg');
 assert.equal(sql.prepare('PRAGMA user_version').get().user_version,3);sql.close();
});
