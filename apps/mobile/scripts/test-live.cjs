const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
function load(name){const mod={exports:{}};new Function('exports','require','module',ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src',name),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod.exports,require,mod);return mod.exports;}
const {gpsStatus,distanceIncrement}=load('features/capture/gps.ts');
const {inventoryReducer,emptyState}=load('features/demo/model.ts');
test('GPS age, accuracy and jump rejection',()=>{
 const a={latitude:54,longitude:18,accuracy:3,timestamp:1000};
 assert.equal(gpsStatus(null,1000),'missing');
 assert.equal(gpsStatus(a,12000),'stale');
 assert.equal(gpsStatus({...a,accuracy:80},1000),'low-accuracy');
 assert.equal(distanceIncrement(a,{...a,latitude:55,timestamp:2000},2000),0);
 assert.ok(distanceIncrement(a,{...a,latitude:54.0001,timestamp:2000},2000)>0);
});
test('LIVE never creates simulated observations and respects pause',()=>{
 let s=inventoryReducer(emptyState(),{type:'start',name:'LIVE',mode:'live',now:1});
 const id=s.sessions[0].id;
 for(let i=0;i<6;i++)s=inventoryReducer(s,{type:'tick',now:i+2});
 assert.equal(s.sessions[0].observations.length,0);assert.equal(s.sessions[0].distance,0);
 s=inventoryReducer(s,{type:'live-distance',id,distance:.1,now:10});assert.equal(s.sessions[0].distance,.1);
 s=inventoryReducer(s,{type:'pause',id,now:11});assert.equal(inventoryReducer(s,{type:'live-distance',id,distance:.1,now:12}),s);
});
