const assert = require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');
const source=readFileSync(join(__dirname,'../src/features/demo/model.ts'),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
const exportsObject={};
vm.runInThisContext('(function(exports){'+outputText+'})')(exportsObject);
const m=exportsObject;
const now=Date.UTC(2026,0,1);
const start=()=>m.inventoryReducer(m.emptyState(),{type:'start',name:'Test',now});
const ticks=(state,n)=>{for(let i=0;i<n;i++)state=m.inventoryReducer(state,{type:'tick',now:now+(i+1)*1000});return state;};
const change=(state,type)=>m.inventoryReducer(state,{type,id:m.currentSession(state).id,now:now+6000});
test('start, default name, finish without observations',()=>{
  let s=m.inventoryReducer(m.emptyState(),{type:'start',name:' ',now});
  assert.ok(m.currentSession(s).name.startsWith('Przejazd'));
  s=change(s,'finish');
  assert.equal(s.sessions[0].status,'completed');assert.equal(m.currentSession(s),undefined);
  assert.equal(m.statistics(s.sessions).average,null);
});
test('one session even while paused; reset blocked',()=>{
  let s=start();assert.equal(m.inventoryReducer(s,{type:'start',name:'2',now}),s);
  s=change(s,'pause');assert.equal(m.inventoryReducer(s,{type:'start',name:'2',now}),s);
  assert.equal(m.inventoryReducer(s,{type:'reset',empty:true,now}),s);
});
test('pause/resume preserves active time, distance and detection cadence',()=>{
  let s=ticks(start(),4);s=change(s,'pause');
  assert.equal(ticks(s,10),s);s=change(s,'resume');s=ticks(s,1);
  assert.equal(s.sessions[0].duration,5);assert.equal(s.sessions[0].observations.length,1);assert.equal(s.sessions[0].distance,0.0625);
});
test('deterministic observations with unique ids and source',()=>{
  const s=ticks(start(),40), o=s.sessions[0].observations;
  assert.equal(o.length,8);assert.equal(new Set(o.map(x=>x.id)).size,8);
  assert.equal(o[0].signCode,'A-7');assert.equal(o[2].value,50);assert.ok(o.every(x=>x.source==='simulation'&&x.sessionId===s.sessions[0].id));
});
test('finish and cancellation stop ticks; duplicate finish is harmless',()=>{
  let s=ticks(start(),5);const id=s.sessions[0].id;s=change(s,'finish');
  assert.equal(ticks(s,20),s);assert.equal(m.inventoryReducer(s,{type:'finish',id,now}),s);
  let c=change(start(),'cancel');assert.equal(c.sessions[0].status,'cancelled');assert.equal(ticks(c,5),c);
});
test('verification affects counts and retains rejected records',()=>{
  let s=ticks(start(),10);const o=s.sessions[0].observations[0];
  s=m.inventoryReducer(s,{type:'verify',id:o.id,status:'confirmed'});assert.equal(m.statistics(s.sessions).pending,1);
  s=m.inventoryReducer(s,{type:'verify',id:o.id,status:'rejected'});assert.equal(m.statistics(s.sessions).count,2);
  s=m.inventoryReducer(s,{type:'verify',id:o.id,status:'pending'});assert.equal(m.statistics(s.sessions).pending,2);
});
test('seed and statistics; reset to empty',()=>{
  let s=m.seedState(now);const stats=m.statistics(s.sessions);
  assert.equal(stats.completed,3);assert.equal(stats.count,24);assert.equal(stats.distance,11.25);
  assert.equal(stats.byCategory.reduce((a,x)=>a+x.count,0),24);assert.ok(stats.average>0);
  s=m.inventoryReducer(s,{type:'reset',empty:true,now});assert.equal(m.statistics(s.sessions).count,0);
});
test('search and filters combine and sort newest first',()=>{
  const s=m.seedState(now);const o=m.allObservations(s.sessions);
  assert.equal(m.filterObservations(o,' b-20 ','prohibition','pending').length,3);
  assert.equal(m.filterObservations(o,'b-20','warning').length,0);
  assert.equal(m.filterSessions(s.sessions,'wrzeszcz','completed').length,1);
  const sorted=m.filterObservations(o,'');assert.ok(sorted.every((x,i)=>i===0||sorted[i-1].detectedAt>=x.detectedAt));
});
