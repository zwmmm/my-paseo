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
    react: { useEffect: callback => callback() },
    '@getpaseo/plugin/client': {
      useComposer: () => local,
      useTranslation: () => ({ t: key => key }),
      useComposers: () => [focused],
      useSettings: () => ({ status: 'ready', values: { quote: { enabled: true } } }),
    },
    './i18n': { messages: {} },
    '../shared/settings': { titleStyleSettings: {} },
    './web': { mountQuote: composer => { mounted = composer; return () => {}; } },
  };
  const js = ts.transpileModule(readFileSync(new URL('../client/quote-mount.tsx', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  vm.runInNewContext(js, { exports, require: name => modules[name] });
  exports.QuoteMount({ theme: {}, layout: { platform: 'web' } });
  assert.equal(mounted, focused);
});
