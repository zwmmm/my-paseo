import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { z } from 'zod';
import { defineSettings, defineSubscription } from '@getpaseo/plugin';
import { parseRegexList } from '../shared/regex.ts';

function load(path, modules) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(js, { exports, require: name => modules[name] });
  return exports;
}

const settings = load('../shared/settings.ts', {
  '@getpaseo/plugin': { defineSettings, defineSubscription },
  zod: { z },
  './regex': { parseRegexList },
});
const { settingsToSave } = load('../client/settings-save.ts', {
  '../shared/settings': settings,
  '../shared/regex': { parseRegexList },
});
const { schema } = settings.titleStyleSettings;

test('invalid title draft does not block saving quote and terminal settings', () => {
  const saved = schema.parse({ titleStyle: { instructions: 'old' } });
  const draft = { quote:{enabled:false}, titleStyle:{...saved.titleStyle,excludeSessionRegex:'['}, terminalPadding:'8' };
  const result = settingsToSave(draft, saved);
  assert.equal(result.quote.enabled, false);
  assert.equal(result.terminalPadding, 8);
  assert.equal(result.titleStyle.excludeSessionRegex, '');
  assert.equal(draft.titleStyle.excludeSessionRegex, '[');
});

test('terminal padding defaults to zero in existing settings and round-trips as pixels', () => {
  const saved = schema.parse({ quote: { enabled: false } });
  assert.equal(saved.terminalPadding, 0);
  const padded = schema.parse(JSON.parse(JSON.stringify(settingsToSave({ ...saved, terminalPadding: '8' }, saved))));
  assert.equal(padded.terminalPadding, 8);
  assert.equal(padded.quote.enabled, false);
  assert.equal(settingsToSave({ ...padded, terminalPadding: '0' }, padded).terminalPadding, 0);
});

test('invalid padding keeps the saved value and lets other changes save', () => {
  const saved = schema.parse({ terminalPadding: 8 });
  for (const value of ['', '-1', '1.5', '2px', '1e2', '9007199254740992']) {
    const draft = { ...saved, terminalPadding: value, quote: { enabled: false } };
    const result = settingsToSave(draft, saved);
    assert.equal(result.terminalPadding, 8, value);
    assert.equal(result.quote.enabled, false, value);
  }
  for (const value of [-1, 1.5, '8', 9007199254740992]) {
    assert.equal(schema.safeParse({ terminalPadding: value }).success, false);
  }
});

test('an editor that has not changed padding preserves the latest saved value', () => {
  const saved = schema.parse({ terminalPadding: 8 });
  const draft = { quote: { enabled: false }, titleStyle: saved.titleStyle };
  const result = settingsToSave(draft, saved);
  assert.equal(result.terminalPadding, 8);
  assert.equal(result.quote.enabled, false);
});
