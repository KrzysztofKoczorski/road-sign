const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');
function load(path){
  const source=readFileSync(join(__dirname,path),'utf8');
  const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
  const m={};vm.runInThisContext('(function(exports){'+outputText+'})')(m);return m;
}
const {seedState}=load('../src/features/demo/model.ts');
const {filterMapObservations,projectPoints,hasCoordinates}=load('../src/features/map/model.ts');
test('map filters source, category, verification and session together',()=>{
  const {sessions}=seedState();
  assert.equal(filterMapObservations(sessions,{source:'edge-ai'}).points.length,0);
  const session=sessions[0],o=session.observations[0];
  const result=filterMapObservations(sessions,{sessionId:session.id,source:o.source,category:o.category,status:o.verificationStatus});
  assert.ok(result.points.length>0);
  assert.ok(result.points.every(p=>p.sessionId===session.id&&p.source===o.source&&p.category===o.category&&p.verificationStatus===o.verificationStatus));
});
test('invalid coordinates excluded; zero valid',()=>{
  const {sessions}=seedState();const o=sessions[0].observations[0];
  for(const [latitude,longitude] of [[null,1],[NaN,1],[91,1],[1,181]])assert.equal(hasCoordinates({...o,latitude,longitude}),false);
  assert.equal(hasCoordinates({...o,latitude:0,longitude:0}),true);
  o.latitude=null;
  const result=filterMapObservations(sessions);
  assert.equal(result.missing,1);assert.equal(result.points.length,23);
});
test('plot fits points, north is up, same position preserved, empty safe',()=>{
  const o=seedState().sessions[0].observations[0];
  const a={...o,latitude:54,longitude:18},b={...o,latitude:54.1,longitude:18.1};
  const [p,q]=projectPoints([a,b]);
  assert.ok(p.x<q.x&&p.y>q.y);
  for(const x of [p,q])assert.ok(x.x>=28&&x.x<=292&&x.y>=28&&x.y<=252);
  const [single]=projectPoints([a]);assert.equal(single.x,160);assert.equal(single.y,140);
  assert.deepEqual(projectPoints([]),[]);
  assert.deepEqual(projectPoints([a,a]).map(x=>[x.x,x.y]),[[160,140],[160,140]]);
});
