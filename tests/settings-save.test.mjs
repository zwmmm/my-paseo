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

test('terminal padding defaults to eight in existing settings and round-trips as pixels', () => {
  const saved = schema.parse({ quote: { enabled: false } });
  assert.equal(saved.terminalPadding, 8);
  const padded = schema.parse(JSON.parse(JSON.stringify(settingsToSave({ ...saved, terminalPadding: '12' }, saved))));
  assert.equal(padded.terminalPadding, 12);
  assert.equal(padded.quote.enabled, false);
  const unpadded = schema.parse(JSON.parse(JSON.stringify(settingsToSave({ ...padded, terminalPadding: '0' }, padded))));
  assert.equal(unpadded.terminalPadding, 0);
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

test('existing settings enable all desktop features and preserve saved terminal pixels', () => {
  const saved = schema.parse({ terminalPadding: 12, quote: { enabled: false } });
  assert.deepEqual(saved.desktop, {
    terminalPaddingEnabled: true,
    compactSidebarEnabled: true,
    explorerExpansionEnabled: true,
  });
  assert.equal(saved.quote.enabled, false);
  assert.equal(settings.desktopPreferences(saved).terminalPadding, 12);
});

test('desktop switches apply independently and turning padding off preserves its configured value', () => {
  const saved = schema.parse({ terminalPadding: 12, desktop: { explorerExpansionEnabled: false } });
  const draft = { quote: saved.quote, titleStyle: saved.titleStyle, desktop: { terminalPaddingEnabled: false } };
  const disabled = schema.parse(JSON.parse(JSON.stringify(settingsToSave(draft, saved))));
  assert.equal(disabled.terminalPadding, 12);
  assert.equal(disabled.desktop.explorerExpansionEnabled, false);
  const effective = settings.desktopPreferences(disabled);
  assert.equal(effective.terminalPadding, 0);
  assert.equal(effective.compactSidebarEnabled, true);
  assert.equal(effective.explorerExpansionEnabled, false);
  const enabled = settingsToSave({ ...draft, desktop: { terminalPaddingEnabled: true, compactSidebarEnabled: false } }, disabled);
  assert.equal(settings.desktopPreferences(enabled).terminalPadding, 12);
  assert.equal(settings.desktopPreferences(enabled).compactSidebarEnabled, false);
});

test('an invalid title prompt cannot block turning title generation off', () => {
  const saved = schema.parse({ titleStyle: { instructions: 'Keep this prompt' } });
  const values = settingsToSave({ titleStyle: { enabled: false, instructions: '' } }, saved);
  assert.equal(values.titleStyle.enabled, false);
  assert.equal(values.titleStyle.instructions, 'Keep this prompt');
  assert.equal(values.quote.enabled, true);
});
