// Test klienta REST bez uruchamiania Metro, na Node 22 z zainstalowanym TypeScript.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const source = readFileSync(join(__dirname, '../src/services/api/client.ts'), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
function load(url, dev, fetch) {
  const exports = {};
  vm.runInNewContext(outputText, { exports, process: { env: { EXPO_PUBLIC_API_URL: url } }, __DEV__: dev, fetch, Headers, AbortController, setTimeout, clearTimeout });
  return exports;
}
const unexpectedFetch = () => { throw new Error('Nie powinno nastąpić żądanie'); };
const ok = () => new Response(JSON.stringify({ status: 'ok' }), { status: 200 });
test('brak URL nie blokuje aplikacji i nie wysyła żądania', async () => {
  let calls = 0;
  const api = load('', true, () => { calls++; return ok(); });
  assert.equal(await api.checkHealth(), 'unconfigured');
  assert.equal(calls, 0);
});
test('GET /health, URL i nagłówek Accept', async () => {
  const api = load('http://127.0.0.1:8000/', true, (url, init) => {
    assert.equal(url, 'http://127.0.0.1:8000/health');
    assert.equal(init.headers.get('Accept'), 'application/json');
    return ok();
  });
  assert.equal(await api.checkHealth(), 'available');
});
test('HTTP w release jest odrzucany przed połączeniem', async () => {
  let calls = 0;
  const api = load('http://localhost:8000', false, () => { calls++; return ok(); });
  assert.equal(await api.checkHealth(), 'unavailable');
  assert.equal(calls, 0);
});
test('HTTP 503 i błąd sieci nie blokują działania', async () => {
  assert.equal(await load('https://example.test', false, () => new Response(null, { status: 503 })).checkHealth(), 'unavailable');
  assert.equal(await load('https://example.test', false, unexpectedFetch).checkHealth(), 'unavailable');
});
test('timeout przerywa żądanie', async () => {
  const api = load('https://example.test', false, (_url, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
  }));
  await assert.rejects(api.request('/health', { timeoutMs: 10 }), /Przekroczono czas/);
});
test('anulowane żądanie nie trafia do sieci', async () => {
  let calls = 0;
  const api = load('https://example.test', false, () => { calls++; return ok(); });
  const controller = new AbortController(); controller.abort();
  assert.equal(await api.checkHealth(controller.signal), 'unavailable');
  assert.equal(calls, 0);
});

test('readiness requires database status; health alone is not enough',async()=>{
  assert.equal(await load('https://example.test',false,ok).checkReadiness(),'unavailable');
  const ready=()=>new Response(JSON.stringify({status:'ready',database:'available'}),{status:200});
  assert.equal(await load('https://example.test',false,ready).checkReadiness(),'available');
});
test('sync ACK must match exact entity and revision; bearer token is not an environment variable',async()=>{
  const api=load('https://example.test',false,(_url,init)=>{
    assert.equal(init.headers.get('Authorization'),'Bearer fixture');
    assert.equal(init.method,'PUT');
    return new Response(JSON.stringify({accepted:true,id:'id',revision:2}),{status:200});
  });
  await api.syncRequest('/api/v1/test','id',2,'fixture',{method:'PUT'});
  await assert.rejects(api.syncRequest('/api/v1/test','id',3,'fixture',{method:'PUT'}),/Nieprawidłowe potwierdzenie/);
});
test('retry-after and transient/permanent HTTP policy',async()=>{
  const api=load('https://example.test',false,()=>new Response(null,{status:429,headers:{'Retry-After':'60'}}));
  const engine=ts.transpileModule(readFileSync(join(__dirname,'../src/services/sync/engine.ts'),'utf8'),
    {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports={};
  vm.runInNewContext(engine,{exports,require:p=>p==='../api/client'?api:{}});
  await assert.rejects(api.request('/test'),error=>{
    assert.equal(error.status,429);assert.equal(error.retryAfterMs,60000);
    assert.equal(exports.retryDelay(error,0),60000);return true;
  });
  assert.equal(exports.retryDelay(new api.ApiError('bad',422),0),undefined);
  assert.equal(exports.retryDelay(new api.ApiError('offline'),100),300000);
  assert.equal(exports.retryDelay(new api.ApiError('conflict',409),0),undefined);
});
