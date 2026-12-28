import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function setup() {
  let local, focused, getComposer;
  const effects = [];
  const modules = {
    react: { useEffect: callback => effects.push(callback), useRef: value => ({ current: value }) },
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }) },
    '@getpaseo/plugin/client': {
      useComposer: () => local,
      useComposers: () => [focused],
      useSettings: () => ({ status: 'ready', values: { quote: { enabled: true } } }),
      useTranslation: () => ({ t: key => key }),
    },
    './i18n': { messages: {} },
    '../shared/settings': { titleStyleSettings: {} },
    './web': { mountQuote: getter => { getComposer = getter; return () => { getComposer = undefined; }; } },
  };
  const js = ts.transpileModule(readFileSync(new URL('../client/quote-mount.tsx', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const context = vm.createContext({ require: name => modules[name], innerWidth: 1000, innerHeight: 800 });
  const loadHost = () => {
    context.exports = {};
    vm.runInContext(`(function () { ${js} })()`, context);
    return context.exports;
  };
  const exports = loadHost();
  return {
    loadHost,
    render(composer, globalFocused, visible, plugin = exports) {
      local = composer; focused = globalFocused;
      const marker = plugin.QuoteMount({ theme: {}, layout: { platform: 'web' } });
      const node = { getClientRects: () => visible ? [{ left: 10, right: 11, top: 10, bottom: 11 }] : [] };
      const attach = value => {
        if (typeof marker.props.ref === 'function') marker.props.ref(value);
        else marker.props.ref.current = value;
      };
      attach(node);
      const cleanup = effects.shift()();
      return {
        show(value) { visible = value; },
        unmount() { attach(null); cleanup(); },
      };
    },
    target: () => getComposer?.(),
  };
}

test('a quote targets the visible composer even if the global focused session is stale', () => {
  const h = setup();
  const previous = { id: 'previous' }, current = { id: 'current' };
  h.render(previous, previous, false);
  h.render(current, previous, true);
  assert.equal(h.target(), current);
});

test('a quote has no target if more than one composer is visible', () => {
  const h = setup();
  const first = { id: 'first' };
  h.render(first, first, true);
  h.render({ id: 'second' }, first, true);
  assert.equal(h.target(), undefined);
});

test('the quote toolbar follows the visible composer across host installations', () => {
  const h = setup();
  const first = { id: 'first' }, second = { id: 'second' };
  const a = h.render(first, first, false);
  const b = h.render(second, second, true, h.loadHost());
  assert.equal(h.target(), second);
  a.show(true);
  assert.equal(h.target(), undefined);
  b.show(false);
  assert.equal(h.target(), first);
  a.show(false);
  b.show(true);
  assert.equal(h.target(), second);
  b.unmount();
  a.show(true);
  assert.equal(h.target(), first);
  a.unmount();
});
