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
    './web': { mountQuote: getter => { getComposer = getter; return () => {}; } },
  };
  const js = ts.transpileModule(readFileSync(new URL('../client/quote-mount.tsx', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  vm.runInNewContext(js, { exports, require: name => modules[name], innerWidth: 1000, innerHeight: 800 });
  return {
    render(composer, globalFocused, visible) {
      local = composer; focused = globalFocused;
      const marker = exports.QuoteMount({ theme: {}, layout: { platform: 'web' } });
      marker?.props.ref({ getClientRects: () => visible ? [{ left: 10, right: 11, top: 10, bottom: 11 }] : [] });
      effects.splice(0).forEach(effect => effect());
    },
    target: () => getComposer(),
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
