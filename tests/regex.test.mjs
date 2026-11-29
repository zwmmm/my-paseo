import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchesWorkspace, parseRegex } from '../shared/regex.ts';
test('workspace filtering supports raw and delimited expressions', () => {
  assert.equal(matchesWorkspace('^wks_bot_', 'wks_bot_123'), true);
  assert.equal(matchesWorkspace('/^wks_(test|tmp)/i', 'WKS_TEST_1'), true);
  assert.equal(matchesWorkspace('^wks_bot_', 'agent_wks_bot_1'), false);
  assert.equal(matchesWorkspace('', 'wks_bot_1'), false);
  assert.equal(matchesWorkspace('/x/g', 'x'), true);
  assert.equal(matchesWorkspace('/x/g', 'x'), true);
  assert.throws(() => parseRegex('/[/'));
});
