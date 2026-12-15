import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createShareHeaders } from '../client/share-header.ts';

function setup(api) {
  const buttons = new Map();
  const opened = [];
  const headers = createShareHeaders({
    ...api,
    addHeaderButton({ workspaceId, button }) {
      assert.ok(!buttons.has(workspaceId));
      buttons.set(workspaceId, button);
      return { remove: () => buttons.delete(workspaceId) };
    },
    openPanel: (id, target) => opened.push([id, target]),
  }, '截图');
  return { headers, buttons, opened };
}

test('one workspace button follows the focused tab on each click, including split panes', () => {
  const layout = {
    focusedTabId: 'left',
    tabs: [
      { id: 'left', panelId: 'paseo/agent', params: { agentId: 'a' } },
      { id: 'right', panelId: 'paseo/agent', params: { agentId: 'b' } },
      { id: 'file', panelId: 'paseo/file', params: { path: 'file.ts' } },
    ],
  };
  const { headers, buttons, opened } = setup({ workspaceLayout: () => ({ get: () => layout }) });
  const leave = headers.attach('ws', 'a');
  const button = buttons.get('ws');
  button.behavior.onPress();
  leave();
  headers.attach('ws', 'b');
  assert.equal(buttons.get('ws'), button);
  layout.focusedTabId = 'right';
  button.behavior.onPress();
  layout.focusedTabId = 'file';
  button.behavior.onPress();
  layout.focusedTabId = null;
  button.behavior.onPress();
  assert.deepEqual(opened, [
    ['share-image', { workspaceId: 'ws', agentId: 'a' }],
    ['share-image', { workspaceId: 'ws', agentId: 'b' }],
  ]);
  headers.dispose();
  assert.equal(buttons.size, 0);
});

test('older hosts resolve focus at click time within the button’s workspace', () => {
  const handles = { a: {}, b: {}, other: {} };
  let focused = 'a';
  const { headers, buttons, opened } = setup({
    composers: selector => [handles[selector.focused ? focused : selector.agentId]],
  });
  headers.attach('ws', 'a');
  headers.attach('ws', 'b');
  headers.attach('other', 'other');
  const button = buttons.get('ws');
  for (focused of ['a', 'b', 'other', null]) button.behavior.onPress();
  assert.deepEqual(opened.map(([, target]) => target.agentId), ['a', 'b']);
  headers.dispose();
  assert.equal(buttons.size, 0);
});
