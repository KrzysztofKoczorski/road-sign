const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const ts=require('typescript');
function load(relative,requireFn,clock=Date){
  const mod={exports:{}};
  const source=fs.readFileSync(path.join(__dirname,relative),'utf8');
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function('exports','require','module','Date',js)(mod.exports,requireFn,mod,clock);
  return mod.exports;
}
const contract=load('../src/features/detection/contract.ts',require);
const manifest={schemaVersion:1,name:'TEST FIXTURE (not a model)',version:'1',format:'onnx',runtime:'onnxruntime-react-native',sizeBytes:4,license:'fixture',input:{name:'images',width:32,height:32,layout:'NCHW',dtype:'float32',color:'RGB',normalization:'zero-one',resize:'stretch'},output:{name:'out',format:'xyxy-score-class',coordinates:'pixels',nms:false},confidenceThreshold:.5,iouThreshold:.45,classes:[{id:0,code:'A-7',name:'Test',category:'warning'}]};
function fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'roadsign-model-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const picks=[];let tick=1700000000000;
  const join=(parts)=>path.join(...parts.map(p=>typeof p==='string'?p:p.uri));
  class Directory{
    constructor(...parts){this.uri=join(parts);}
    get name(){return path.basename(this.uri);}
    get exists(){return fs.existsSync(this.uri)&&fs.statSync(this.uri).isDirectory();}
    create(opts={}){if(opts.idempotent&&this.exists)return;fs.mkdirSync(this.uri,{recursive:!!opts.intermediates});}
    list(){return fs.readdirSync(this.uri,{withFileTypes:true}).map(e=>e.isDirectory()?new Directory(this,e.name):new File(this,e.name));}
    delete(){fs.rmSync(this.uri,{recursive:true});}
  }
  class File{
    constructor(...parts){this.uri=join(parts);}
    get exists(){return fs.existsSync(this.uri)&&fs.statSync(this.uri).isFile();}
    get size(){return this.exists?fs.statSync(this.uri).size:0;}
    async text(){return fs.readFileSync(this.uri,'utf8');}
    create(){fs.writeFileSync(this.uri,'',{flag:'wx'});}
    delete(){fs.unlinkSync(this.uri);}
    static async pickFileAsync(){const p=picks.shift();if(p instanceof Error)throw p;if(!p)throw Error('Cancelled');return p;}
  }
  const doc=new Directory(dir,'documents');doc.create();
  const inputs=new Directory(dir,'inputs');inputs.create();
  const api=load('../src/services/inference/onnx.ts',(id)=>{
    if(id==='expo-file-system')return {File,Directory,Paths:{document:doc,availableDiskSpace:1000000000}};
    if(id==='expo-file-system/legacy')return {copyAsync:async({from,to})=>fs.copyFileSync(from,to,fs.constants.COPYFILE_EXCL)};
    if(id==='expo-image-manipulator'||id==='jpeg-js')return {};
    if(id.endsWith('/detection/contract'))return contract;
    throw Error('Unexpected dependency '+id);
  },{now:()=>++tick});
  function select(version,bytes=4,override={}){
    const m=new File(inputs,'manifest.json'),model=new File(inputs,'model.onnx');
    fs.writeFileSync(m.uri,JSON.stringify({...manifest,version,...override}));
    fs.writeFileSync(model.uri,Buffer.alloc(bytes));
    picks.push(m,model);
  }
  return {api,doc,select,picks,File,Directory};
}
test('local import selects newest validated slot, retains two and rolls back',async t=>{
  const {api,select,doc,Directory}=fixture(t);
  assert.equal((await api.inspectModel()).manifest,null);
  for(const version of ['1','2','3']){
    select(version);assert.equal((await api.installLocalModel(()=>{})).version,version);
    assert.equal((await api.inspectModel()).manifest.version,version);
  }
  const slots=new Directory(doc,'roadsign','models').list();
  assert.equal(slots.length,2);
  assert.equal(api.canRollbackModel(),true);
  api.rollbackLocalModel();
  assert.equal((await api.inspectModel()).manifest.version,'2');
  assert.equal(api.canRollbackModel(),false);
});
test('wrong size or cancelled picker preserves installed model; abandoned slots ignored',async t=>{
  const {api,select,picks,doc,Directory}=fixture(t);
  select('1');await api.installLocalModel(()=>{});
  select('bad',2);await assert.rejects(api.installLocalModel(()=>{}),/Rozmiar/);
  assert.equal((await api.inspectModel()).manifest.version,'1');
  picks.push(new Error('Cancelled'));await assert.rejects(api.installLocalModel(()=>{}),/Cancelled/);
  const abandoned=new Directory(doc,'roadsign','models','model-1999999999999-abandoned');abandoned.create();
  assert.equal((await api.inspectModel()).manifest.version,'1');
  select('2');await api.installLocalModel(()=>{});
  assert.equal(abandoned.exists,false);
});
test('invalid manifest does not replace legacy debug model',async t=>{
  const {api,select,doc,Directory,File}=fixture(t);
  const legacy=new Directory(doc,'roadsign');legacy.create();
  fs.writeFileSync(new File(legacy,'model-manifest.json').uri,JSON.stringify({...manifest,version:'legacy'}));
  fs.writeFileSync(new File(legacy,'model.onnx').uri,Buffer.alloc(4));
  select('bad',4,{classes:[]});
  await assert.rejects(api.installLocalModel(()=>{}),/manifest/);
  assert.equal((await api.inspectModel()).manifest.version,'legacy');
});
