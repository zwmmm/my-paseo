import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
test('invalid title draft does not block saving quote settings', () => {
  const source = readFileSync(new URL('../client/settings-save.ts', import.meta.url), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(js, { exports, require: name => name === '../shared/regex' ? { parseRegexList: value => value.split('\n').map(line => new RegExp(line)) } : {} });
  const saved = { quote:{enabled:true}, titleStyle:{enabled:true,instructions:'old',model:'',excludeSessionRegex:'',excludeMetadataRegex:''} };
  const draft = { quote:{enabled:false}, titleStyle:{...saved.titleStyle,excludeSessionRegex:'['} };
  const result = exports.settingsToSave(draft, saved);
  assert.equal(result.quote.enabled, false);
  assert.equal(result.titleStyle.excludeSessionRegex, '');
  assert.equal(draft.titleStyle.excludeSessionRegex, '[');
});
