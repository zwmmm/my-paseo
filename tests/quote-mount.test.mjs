import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

test('the focused composer can mount even when the host supplies separate wrapper objects', () => {
  const local = { context: 'agent' };
  const focused = { context: 'agent' };
  let mounted = null;
  const modules = {
    react: { useEffect: callback => callback(), useRef: value => ({ current: value }) },
    '@getpaseo/plugin/client': {
      useComposer: () => local,
      useTranslation: () => ({ t: key => key }),
      useComposers: () => [focused],
      useSettings: () => ({ status: 'ready', values: { quote: { enabled: true } } }),
    },
    './i18n': { messages: {} },
    '../shared/settings': { titleStyleSettings: {} },
    './web': { mountQuote: getComposer => { mounted = getComposer(); return () => {}; } },
  };
  const js = ts.transpileModule(readFileSync(new URL('../client/quote-mount.tsx', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  vm.runInNewContext(js, { exports, require: name => modules[name] });
  exports.QuoteMount({ theme: {}, layout: { platform: 'web' } });
  assert.equal(mounted, focused);
});

test('composer state updates reuse the controller and use the latest composer', () => {
  let current = { context: 'agent', prompt: 'first' };
  const ref = { current: undefined };
  let previous;
  let mounts = 0;
  let getComposer;
  const modules = {
    react: {
      useRef: () => ref,
      useEffect: (callback, deps) => {
        if (!previous || deps.some((value, index) => value !== previous[index])) { callback(); mounts++; }
        previous = deps;
      },
    },
    '@getpaseo/plugin/client': {
      useComposers: () => [current],
      useSettings: () => ({ status: 'ready', values: { quote: { enabled: true } } }),
      useTranslation: () => ({ t: key => key }),
    },
    './i18n': { messages: {} },
    '../shared/settings': { titleStyleSettings: {} },
    './web': { mountQuote: value => { getComposer = value; return () => {}; } },
  };
  const js = ts.transpileModule(readFileSync(new URL('../client/quote-mount.tsx', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  vm.runInNewContext(js, { exports, require: name => modules[name] });
  const props = { theme: {}, layout: { platform: 'web' } };
  exports.QuoteMount(props);
  current = { context: 'agent', prompt: 'second' };
  exports.QuoteMount(props);
  assert.equal(mounts, 1);
  assert.equal(getComposer(), current);
});
