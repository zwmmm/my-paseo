import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function setup({ code = false, rect = {left:50,right:200,top:20,bottom:40,width:150,height:20} } = {}) {
  const events = {}, winEvents = {}, buttonEvents = {};
  let host, button, added, focused = false;
  const message = {};
  const scroll = {getClientRects:()=>[1], contains:()=>true, getBoundingClientRect:()=>({left:0,right:500,top:0,bottom:200})};
  const codeNode = {};
  class Element {}
  const start = Object.assign(new Element(), { closest(selector) { if(selector.includes('agent-chat-scroll')) return scroll; if(selector.includes('assistant-message')) return message; if(selector === 'pre, code') return code ? codeNode : null; if(selector === 'code') return code ? codeNode : null; return null; } });
  const range = {startContainer:start,endContainer:start,startOffset:0,endOffset:4,getClientRects:()=>[rect]};
  const make = tag => { const node = {style:{},addEventListener:(name,cb)=>{if(tag==='button')buttonEvents[name]=cb;},append(){},setAttribute(){},remove(){}}; if(tag==='button')button=node; if(tag==='div')host=Object.assign(node,{open:false,attachShadow:()=>({append(){}}),matches:()=>host.open,showPopover:()=>{host.open=true;},hidePopover:()=>{host.open=false;}});return node; };
  const document = {createElement:make,body:{append(){}},querySelectorAll:()=>[scroll],addEventListener:(name,fn)=>{events[name]=fn;},removeEventListener(){}};
  const window = {getSelection:()=>({isCollapsed:false,rangeCount:1,getRangeAt:()=>range,toString:()=> 'some code'}), addEventListener:(name,fn)=>{winEvents[name]=fn;},removeEventListener(){}};
  const js=ts.transpileModule(readFileSync(new URL('../client/web.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
  const exports={};vm.runInNewContext(js,{exports,document,window,Element,globalThis:{},Symbol,setTimeout,clearTimeout,innerHeight:300,innerWidth:500,crypto:{randomUUID:()=> 'id'}});
  const dispose=exports.mountQuote(()=>({addAttachment:({item})=>{added=item;},focus:async()=>{focused = !!added;}}),{colors:{border:'#000',surface2:'#fff',foreground:'#000'}},{quote:'引用',separate:'请分段引用'});
  return {events,winEvents,buttonEvents,host,button,dispose,getAdded:()=>added,getFocused:()=>focused};
}
const tick=()=>new Promise(resolve=>setTimeout(resolve,8));
test('Escape keeps a dismissed selection hidden during scroll',async()=>{const h=setup();h.events.selectionchange();await tick();assert.equal(h.host.open,true);h.events.keydown({key:'Escape'});h.winEvents.scroll();await tick();assert.equal(h.host.open,false);h.dispose();});
test('code selection is sent fenced and does not reopen on scroll',async()=>{const h=setup({code:true});h.events.selectionchange();await tick();h.buttonEvents.click();assert.equal(h.getAdded().text,'```\nsome code\n```');h.winEvents.scroll();await tick();assert.equal(h.host.open,false);h.dispose();});
test('toolbar moves below selection when insufficient space above',async()=>{const h=setup();h.events.selectionchange();await tick();assert.ok(parseFloat(h.host.style.top)>=40);h.dispose();});
test('toolbar stays hidden when selection is clipped outside the chat',async()=>{const h=setup({rect:{left:50,right:200,top:220,bottom:240,width:150,height:20}});h.events.selectionchange();await tick();assert.equal(h.host.open,false);h.dispose();});
test('quoting adds the attachment before focusing the composer', async () => {
  const h=setup({code:true});
  h.events.selectionchange();await tick();
  h.buttonEvents.click();
  assert.equal(h.getAdded().text, '```\nsome code\n```');
  assert.equal(h.getFocused(), true);
  h.dispose();
});
