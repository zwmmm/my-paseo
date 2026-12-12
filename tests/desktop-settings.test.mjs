import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

test('desktop layout recovers when the first host lookup is interrupted by a disconnect', async () => {
  const styles = new Set();
  let expanded = false;
  const modules = {
    '../shared/settings': { desktopSettingsUpdates: {} },
    './web': { isPaseoDesktop: () => true },
    './compact-sidebar': { mountCompactSidebar: () => () => {} },
    './explorer-overlay': { mountExplorerOverlay: () => { expanded = true; return () => { expanded = false; }; } },
  };
  const source = readFileSync(new URL('../client/desktop-settings.ts', import.meta.url), 'utf8');
  const exports = {};
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
  } }).outputText, {
    exports, require: name => modules[name], AbortController, EventTarget,
    window: { navigation: new EventTarget(), location: { pathname: '/h/local/workspace/demo' } },
    document: {
      createElement: () => ({ remove() { styles.delete(this); } }),
      head: { append: style => styles.add(style) },
    },
  });

  let connected = false;
  let deliver;
  const stop = exports.mountDesktopSettings({
    paseo: { hosts: { async list() {
      if (!connected) throw new Error('Transport closed');
      return { self: { serverId: 'local' } };
    } } },
    subscribe(_contract, _input, receive) {
      deliver = receive;
      return { ready: Promise.resolve() };
    },
  });
  const preferences = { terminalPadding: 12, explorerExpansionEnabled: true, compactSidebarEnabled: true };
  deliver(preferences);
  await new Promise(resolve => setImmediate(resolve));
  connected = true;
  deliver(preferences);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(expanded, true);
  assert.match([...styles][0].textContent, /padding: 12px/);
  stop();
  assert.equal(expanded, false);
  assert.equal(styles.size, 0);
});
