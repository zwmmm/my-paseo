import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchesWorkspace, matchesMetadata, parseRegex } from '../shared/regex.ts';
test('ID filtering supports raw and delimited expressions', () => {
  assert.equal(matchesWorkspace('^wks_bot_', 'wks_bot_123'), true);
  assert.equal(matchesWorkspace('/^wks_(test|tmp)/i', 'WKS_TEST_1'), true);
  assert.equal(matchesWorkspace('^wks_bot_', 'agent_wks_bot_1'), false);
  assert.equal(matchesWorkspace('', 'wks_bot_1'), false);
  assert.equal(matchesWorkspace('/x/g', 'x'), true);
  assert.equal(matchesWorkspace('/x/g', 'x'), true);
  assert.throws(() => parseRegex('/[/'));
});
test('multiple newline-separated rules independently filter IDs', () => {
  assert.equal(matchesWorkspace('^wks_alpha$\n/^wks_beta$/i', 'WKS_BETA'), true);
  assert.equal(matchesWorkspace('^wks_alpha$\n/^wks_beta$/i', 'wks_gamma'), false);
  assert.throws(() => matchesWorkspace('^wks_alpha$\n/[/', 'wks_alpha'));
});
test('metadata rules match keys, support multiple rules and reset global regex state', () => {
  const metadata = {'unrelated':'x','personal-assistants.bot-id':'primary'};
  assert.equal(matchesMetadata('/^other$/\n/^personal-assistants\\.bot-id$/g', metadata), true);
  assert.equal(matchesMetadata('^other$', metadata), false);
  assert.equal(matchesMetadata('', metadata), false);
  assert.throws(() => matchesMetadata('^valid$\n/[/', metadata));
});
