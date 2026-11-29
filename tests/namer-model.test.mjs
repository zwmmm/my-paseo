import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
function load(config = {}) {
  const modules={'node:fs/promises':{readFile:async path => path.endsWith('/config.json') ? JSON.stringify(config) : '{"values":{}}'},'node:os':{homedir:()=>'/tmp'},'node:path':{join:(...p)=>p.join('/')},'../shared/settings':{titleStyleSettings:{id:'mypaseo',schema:{parse:()=>({titleStyle:{enabled:true,model:'',instructions:'title',excludeSessionRegex:'',excludeMetadataRegex:''}})}}},'../shared/regex':{matchesWorkspace:()=>false,matchesMetadata:()=>false}};
  const js=ts.transpileModule(readFileSync(new URL('../server/namer.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
  const exports={};vm.runInNewContext(js,{exports,require:name=>modules[name],process:{env:{}},console,Date,Set,Map});return exports;
}
function fixture(config, providers) {
  const used=[];const workspace={refresh:async()=>({name:'initial'}),setTitle:async()=>{},agents:{create:async x=>{used.push(x.config.provider);return {waitForFinish:async()=>({status:'idle',lastMessage:'{"title":"Title"}'}),archive:async()=>{}};}}};
  return {used,paseo:{config:{get:async()=>({config:{}})},providers,workspaces:{ref:()=>workspace},agents:{ref:()=>({timeline:{refetch:async()=>({items:[]})},refresh:async()=>({agent:{provider:'codex',model:'current'}})})}}};
}
test('manual metadata model is read from agents metadataGeneration',async()=>{const {paseo,used}=fixture({agents:{metadataGeneration:{providers:[{provider:'codex',model:'manual'}]}}},{});await load({agents:{metadataGeneration:{providers:[{provider:'codex',model:'manual'}]}}}).nameWorkspace(paseo,{id:'a',workspaceId:'w',title:'initial',provider:'codex',cwd:'/tmp'},Date.now());assert.equal(used[0],'codex/manual');});
test('automatic metadata selects an available preferred model',async()=>{const providers={listAvailable:async()=>({providers:[{provider:'codex',available:true}]}),listModels:async()=>({models:[{id:'gpt-5.4-mini',label:'GPT-5.4 mini'}]})};const {paseo,used}=fixture({agents:{metadataGeneration:{providers:[]}}},providers);await load().nameWorkspace(paseo,{id:'a',workspaceId:'w',title:'initial',provider:'codex',cwd:'/tmp'},Date.now());assert.equal(used[0],'codex/gpt-5.4-mini');});
test('failed manual metadata model falls back to the next configured model', async () => {
  const {paseo,used}=fixture({agents:{metadataGeneration:{providers:[{provider:'codex',model:'first'},{provider:'codex',model:'second'}]}}},{});
  const workspace=paseo.workspaces.ref();
  workspace.agents.create=async x=>{used.push(x.config.provider);if(x.config.provider==='codex/first')throw Error('unavailable');return {waitForFinish:async()=>({status:'idle',lastMessage:'{"title":"Title"}'}),archive:async()=>{}};};
  await load({agents:{metadataGeneration:{providers:[{provider:'codex',model:'first'},{provider:'codex',model:'second'}]}}}).nameWorkspace(paseo,{id:'a',workspaceId:'w',title:'initial',provider:'codex',cwd:'/tmp'},Date.now());
  assert.deepEqual(used,['codex/first','codex/second']);
});
