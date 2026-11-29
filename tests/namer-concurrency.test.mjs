import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

test('concurrent agent events in one workspace create only one title generator', async () => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  let created = 0;
  const workspace = { refresh: async () => ({ name: 'Initial' }), setTitle: async () => {}, agents: { create: async () => { created++; return { waitForFinish: async () => ({status:'idle',lastMessage:'{"title":"Title"}'}), archive: async () => {} }; } } };
  const paseo = { agents: { ref: () => ({ refresh: async () => { await gate; return { agent: { title: 'Initial' } }; }, timeline: { refetch: async () => ({items:[]}) } }) }, workspaces: { ref: () => workspace }, config: { get: async () => ({ config: { agents: { metadataGeneration: { providers: [{ provider:'codex' }] } } } }) } };
  const modules = { 'node:fs/promises': { readFile: async path => path.endsWith('/config.json') ? JSON.stringify({agents:{metadataGeneration:{providers:[{provider:'codex'}]}}}) : '{"values":{}}' }, 'node:os': { homedir: () => '/tmp' }, 'node:path': { join: (...p) => p.join('/') }, '../shared/settings': { titleStyleSettings: { id:'mypaseo', schema: { parse: () => ({titleStyle:{enabled:true, model:'',instructions:'title',excludeSessionRegex:'',excludeMetadataRegex:''}}) } } }, '../shared/regex': { matchesWorkspace: () => false, matchesMetadata: () => false } };
  const js = ts.transpileModule(readFileSync(new URL('../server/namer.ts', import.meta.url), 'utf8'), { compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true} }).outputText;
  const exports = {};
  vm.runInNewContext(js, { exports, require: name => modules[name], process:{env:{}}, console, Date, Set, Map });
  const agent = { workspaceId:'workspace-1', id:'agent-1', title:null };
  const first = exports.nameWorkspace(paseo, agent, Date.now());
  const second = exports.nameWorkspace(paseo, agent, Date.now());
  release();
  await Promise.all([first, second]);
  assert.equal(created, 1);
});

test('matching session ID skips model resolution and title generator creation', async () => {
  let created = 0;
  let modelRead = 0;
  const modules = { 'node:fs/promises': { readFile: async path => path.endsWith('/config.json') ? JSON.stringify({agents:{metadataGeneration:{providers:[{provider:'codex'}]}}}) : '{"values":{}}' }, 'node:os': { homedir: () => '/tmp' }, 'node:path': { join: (...p) => p.join('/') }, '../shared/settings': { titleStyleSettings: { id:'mypaseo', schema: { parse: () => ({titleStyle:{enabled:true,model:'',instructions:'title',excludeSessionRegex:'^bot-agent$',excludeMetadataRegex:''}}) } } }, '../shared/regex': { matchesWorkspace: (pattern, id) => !!pattern && new RegExp(pattern).test(id), matchesMetadata: () => false } };
  const js = ts.transpileModule(readFileSync(new URL('../server/namer.ts', import.meta.url), 'utf8'), { compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true} }).outputText;
  const exports = {};
  vm.runInNewContext(js, { exports, require: name => modules[name], process:{env:{}}, console, Date, Set, Map });
  const paseo = { config:{get:async()=>{modelRead++;return {config:{}};}}, workspaces:{ref:()=>({agents:{create:async()=>{created++;}}})} };
  await exports.nameWorkspace(paseo, {workspaceId:'wks_c8ae576b7acf5463',id:'bot-agent',title:'Memory extractor'}, Date.now());
  assert.equal(modelRead, 0);
  assert.equal(created, 0);
});
test('configured metadata rules skip matching agents and extractors', async () => {
  let modelRead = 0;
  const modules = { 'node:fs/promises': { readFile: async path => path.endsWith('/config.json') ? (modelRead++, JSON.stringify({agents:{metadataGeneration:{providers:[{provider:'codex'}]}}})) : '{"values":{}}' }, 'node:os': { homedir: () => '/tmp' }, 'node:path': { join: (...p) => p.join('/') }, '../shared/settings': { titleStyleSettings: { id:'mypaseo', schema: { parse: () => ({titleStyle:{enabled:true,model:'',instructions:'title',excludeSessionRegex:'',excludeMetadataRegex:'^personal-assistants\\.(bot-id|memory-extractor)$'}}) } } }, '../shared/regex': { matchesWorkspace: () => false, matchesMetadata: (pattern, metadata) => Object.keys(metadata ?? {}).some(key => new RegExp(pattern).test(key)) } };
  const js = ts.transpileModule(readFileSync(new URL('../server/namer.ts', import.meta.url), 'utf8'), { compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true} }).outputText;
  const exports = {};
  vm.runInNewContext(js, { exports, require: name => modules[name], process:{env:{}}, console, Date, Set, Map });
  const paseo={ config:{get:async()=>{modelRead++;return {config:{}};}},workspaces:{ref:()=>({refresh:async()=>({name:'Bot'})})} };
  await exports.nameWorkspace(paseo, {workspaceId:'wks_new_1',id:'a',title:'bot',metadata:{'personal-assistants.bot-id':'primary'}},Date.now());
  await exports.nameWorkspace(paseo, {workspaceId:'wks_new_2',id:'b',title:'Memory extractor',metadata:{'personal-assistants.memory-extractor':'primary'}},Date.now());
  assert.equal(modelRead,0);
});
