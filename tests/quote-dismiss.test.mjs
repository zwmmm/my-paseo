import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

test('clicking outside the quote bar dismisses it even when the selection remains', async () => {
  const listeners = {};
  const windowListeners = {};
  let host;
  const message = {};
  const scroll = { getClientRects: () => [1], contains: () => true, getBoundingClientRect: () => ({left:0,right:1000,top:0,bottom:800}) };
  const start = { closest: selector => selector.includes('agent-chat-scroll') ? scroll : selector.includes('assistant-message') ? message : null };
  const range = { startContainer: start, startOffset: 0, endContainer: start, endOffset: 4, getClientRects: () => [{ width: 40, height: 20, left: 30, right: 70, top: 50, bottom: 70 }] };
  class Element { }
  Object.setPrototypeOf(start, Element.prototype);
  const make = tag => {
    const node = { style: {}, addEventListener() {}, append() {}, setAttribute() {}, remove() {} };
    if (tag === 'div') {
      host = Object.assign(node, { open: false, attachShadow: () => ({ append() {} }), matches: () => host.open, showPopover: () => { host.open = true; }, hidePopover: () => { host.open = false; } });
    }
    return node;
  };
  const document = { createElement: make, body: { append() {} }, querySelectorAll: selector => selector === '[popover]' ? [] : [scroll], addEventListener: (name, fn) => { listeners[name] = fn; }, removeEventListener() {} };
  const window = { getSelection: () => ({ isCollapsed: false, rangeCount: 1, getRangeAt: () => range, toString: () => 'quoted text' }), addEventListener: (name, fn) => { windowListeners[name] = fn; }, removeEventListener() {} };
  const source = readFileSync(new URL('../client/web.ts', import.meta.url), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(js, { exports, document, window, Element, globalThis: {}, Symbol, setTimeout, clearTimeout, innerHeight: 800, innerWidth: 1000 });
  const dispose = exports.mountQuote(() => ({}), { colors: { border: '#000', surface2: '#fff', foreground: '#000' } }, { quote: '引用', separate: '请分段引用' });
  listeners.selectionchange();
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(host.open, true);
  listeners.pointerdown?.({ target: {}, composedPath: () => [host] });
  assert.equal(host.open, true);
  listeners.pointerdown?.({ target: {}, composedPath: () => [] });
  assert.equal(host.open, false);
  windowListeners.scroll();
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(host.open, false, 'scroll must not reopen a dismissed selection');
  range.endOffset = 8;
  listeners.selectionchange();
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(host.open, true, 'a new selection can open the bar');
  dispose();
});
