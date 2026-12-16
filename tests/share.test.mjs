import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareMessages, latestSelection, selectToEnd, renderMarkdown } from '../client/share.ts';

test('share keeps the question and final answer, never tool data, progress or thought text', () => {
  const entries = [
    { type: 'user_message', text: ' 为什么？ ' },
    { type: 'assistant_message', text: '我来查一下' },
    { type: 'tool_call', text: 'private output' },
    { type: 'reasoning', text: 'private thoughts' },
    { type: 'assistant_message', text: '<think>hidden\nplan</think>答案' },
    { type: 'notification', message: 'notice' },
    { type: 'plugin', data: 'metadata' },
    { type: 'error', message: 'error' },
  ].map((item, seqStart) => ({ item, seqStart, turnId: 'first' }));
  assert.deepEqual(shareMessages(entries), [
    { id: 0, role: 'user', text: '为什么？' },
    { id: 4, role: 'assistant', text: '答案' },
  ]);
});

test('choice starts at the last question and skips blank and unfinished thoughts', () => {
  const messages = shareMessages([
    { seqStart: 1, item: { type: 'assistant_message', text: 'Earlier' } },
    { seqStart: 2, item: { type: 'user_message', text: 'Question' } },
    { seqStart: 3, item: { type: 'assistant_message', text: 'Answer' } },
    { seqStart: 4, item: { type: 'user_message', text: '  ' } },
    { seqStart: 5, item: { type: 'assistant_message', text: '<think>still thinking' } },
  ]);
  assert.deepEqual(messages.map(m => m.text), ['Earlier', 'Question', 'Answer']);
  assert.deepEqual([...latestSelection(messages)], [2, 3]);
});

test('selecting to the end replaces a scattered selection and keeps it for undo', () => {
  const messages = [
    { id: 1, role: 'user', text: 'First' },
    { id: 5, role: 'assistant', text: 'Answer' },
    { id: 8, role: 'user', text: 'Next' },
    { id: 12, role: 'assistant', text: 'Last' },
  ];
  const initial = { selected: new Set([1, 5, 12]) };
  const range = selectToEnd(messages, 1, initial);
  assert.deepEqual([...range.selected], [5, 8, 12]);
  assert.deepEqual([...range.previous], [1, 5, 12]);
  const repeated = selectToEnd(messages, 1, range);
  assert.deepEqual([...repeated.previous], [1, 5, 12]);
  const all = selectToEnd(messages, 0, repeated);
  assert.deepEqual([...all.selected], [1, 5, 8, 12]);
  assert.deepEqual([...all.previous], [5, 8, 12]);
});

test('selecting the default range does not create an undo step', () => {
  const messages = [{ id: 2, role: 'user', text: 'Q' }, { id: 4, role: 'assistant', text: 'A' }];
  const range = selectToEnd(messages, 0, { selected: latestSelection(messages) });
  assert.equal(range.previous, undefined);
});

test('independent assistant turns stay separate even without a question', () => {
  const messages = shareMessages(['a', 'b'].map((turnId, seqStart) =>
    ({ seqStart, turnId, item: { type: 'assistant_message', text: turnId } })));
  assert.deepEqual(messages.map(m => m.text), ['a', 'b']);
  assert.deepEqual([...latestSelection(messages)], [1]);
});

test('a progress update before a tool is not shared as the final answer of an unfinished turn', () => {
  const messages = shareMessages([
    { seqStart: 1, turnId: 't', item: { type: 'user_message', text: '问题' } },
    { seqStart: 2, turnId: 't', item: { type: 'assistant_message', text: '我来检查' } },
    { seqStart: 3, turnId: 't', item: { type: 'tool_call' } },
  ]);
  assert.deepEqual(messages.map(m => m.text), ['问题']);
});

test('share replaces standalone ChatHTML cards with localized labels and keeps card-only replies', () => {
  const card = { id: 'demo', version: 1, key: 'a'.repeat(64) };
  const plain = '::chathtml' + JSON.stringify(card);
  const titled = '::chathtml' + JSON.stringify({ ...card, title: '套餐对比', mode: 'wide' });
  const messages = shareMessages([
    { seqStart: 1, item: { type: 'user_message', text: plain } },
    { seqStart: 2, item: { type: 'assistant_message', text: '结果\r\n  ' + titled + '\r\n' + plain + '\r\n结束' } },
    { seqStart: 3, turnId: 'next', item: { type: 'assistant_message', text: plain } },
  ], '交互卡片');
  assert.deepEqual(messages.map(m => m.text), [plain, '结果\r\n[交互卡片 · 套餐对比]\r\n[交互卡片]\r\n结束', '[交互卡片]']);
});

test('share preserves ChatHTML examples, inline text and malformed references', () => {
  const ref = '::chathtml' + JSON.stringify({ id: 'example', version: 1, key: 'b'.repeat(64) });
  const text = ['Example: ' + ref, '```md', ref, '```', '~~~', ref, '~~~', '    ' + ref, '::chathtml{...}', '::chathtml{"id":"demo"}'].join('\n');
  assert.equal(shareMessages([{ seqStart: 1, item: { type: 'assistant_message', text } }], 'Interactive card')[0].text, text);
});

test('share removes Markdown dividers without stripping command options, code or user text', () => {
  const answer = ['---', '第一段', '  *** ', '第二段', '_ _ _', '保留 --help 和 a---b', '```yaml', '---', '```', '~~~', '---', '~~~'].join('\r\n');
  const items = shareMessages([
    { seqStart: 1, item: { type: 'user_message', text: '---' } },
    { seqStart: 2, item: { type: 'assistant_message', text: answer } },
    { seqStart: 3, turnId: 'empty', item: { type: 'assistant_message', text: '----' } },
  ]);
  assert.deepEqual(items.map(m => m.text), ['---', '第一段\r\n第二段\r\n保留 --help 和 a---b\r\n```yaml\r\n---\r\n```\r\n~~~\r\n---\r\n~~~']);
});

test('share renders Markdown structure, inline emphasis and nested lists', () => {
  const html = renderMarkdown('## 结论\n\n**可行**，*建议*使用 `npm test`。\n\n> 提示\n\n1. 预览\n   - 检查\n2. 导出');
  for (const fragment of ['<h2>结论</h2>', '<strong>可行</strong>', '<em>建议</em>', '<code>npm test</code>', '<blockquote>', '<ol>', '<ul>', '<li>检查</li>']) {
    assert.ok(html.includes(fragment), fragment);
  }
});

test('share renders tables and fenced code with literal Markdown and HTML', () => {
  const html = renderMarkdown('| 名称 | 数量 |\n| --- | ---: |\n| **项目** | 2 |\n\n```html\n<b>**literal**</b>\n---\n```');
  assert.match(html, /<table>[\s\S]*<th>名称<\/th>[\s\S]*<td><strong>项目<\/strong><\/td>/);
  assert.match(html, /<pre><code[^>]*>&lt;b&gt;\*\*literal\*\*&lt;\/b&gt;\n---/);
});

test('shared Markdown keeps link labels and image descriptions without loading external resources', () => {
  const html = renderMarkdown('[**文档**](https://example.com/token) ![图例](https://example.com/image)\n\n<img src="x" onerror="alert(1)">');
  assert.match(html, /<strong>文档<\/strong>/);
  assert.match(html, /图例/);
  assert.doesNotMatch(html, /<img|<script|href=|example.com/);
});

test('share preserves task status, strikeout and explicit line breaks in Markdown', () => {
  const html = renderMarkdown('- [x] ~~完成~~\n- [ ] 下一步\n\n第一行<br>第二行');
  assert.match(html, /☑.*<del>完成<\/del>/);
  assert.match(html, /☐.*下一步/);
  assert.match(html, /第一行<br>第二行/);
});

test('share excludes Artideck feedback deliveries and withdrawals from selectable messages', () => {
  const notices = [
    ['Artideck', 'ryugi-comments', false],
    ['Artideck', 'ryugi-choices', false],
    ['Ryugi', 'ryugi-answers', true],
  ].map(([name, type, withdrawn], index) => ({
    seqStart: index + 3,
    item: { type: 'user_message', text: [
      `${name} monitor: ${type}${withdrawn ? '（用户已撤回提交）' : ''}`,
      '收到用户反馈',
      JSON.stringify({ type, project: '/private/project', artifact: 'artboard/share', withdrawn }),
      '请读取完整反馈',
    ].join('\r\n') },
  }));
  const messages = shareMessages([
    { seqStart: 1, item: { type: 'user_message', text: '如何截图？' } },
    { seqStart: 2, item: { type: 'assistant_message', text: '点击相机。' } },
    ...notices,
  ]);
  assert.deepEqual(messages.map(m => m.text), ['如何截图？', '点击相机。']);
  assert.deepEqual([...latestSelection(messages)], [1, 2]);
});

test('ordinary messages about Artideck and invalid monitor examples remain selectable', () => {
  for (const text of [
    '解释一下 Artideck monitor: ryugi-comments',
    'Artideck monitor: ryugi-comments\n示例\n{broken',
    'Artideck monitor: ryugi-comments\n示例\n{"type":"ryugi-answers","project":"demo","artifact":"demo"}',
    'Artideck monitor: ryugi-comments\n示例\n{"type":"ryugi-comments"}',
  ]) {
    assert.equal(shareMessages([{ seqStart: 1, item: { type: 'user_message', text } }])[0].text, text);
  }
});
