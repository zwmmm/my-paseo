import type { AgentTimelineItem } from '@getpaseo/protocol/agent-types';
import { Marked } from 'marked';
import { z } from 'zod';

export type ShareMessage = { id: number; role: 'user' | 'assistant'; text: string };
type Entry = { seqStart: number; turnId?: string; item: AgentTimelineItem };

const cardReference = z.strictObject({
  id: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/),
  version: z.number().int().positive(),
  key: z.string().regex(/^[a-f0-9]{64}$/),
  title: z.string().trim().min(1).max(250).optional(),
  mode: z.literal('wide').optional(),
});

function shareAnswer(text: string, label: string) {
  const answer = text.replace(/<(think|thinking|reasoning)>[\s\S]*?(?:<\/\1>|$)/gi, '');
  let fence = '';
  return answer.replace(/^ {0,3}(?:(`{3,}|~{3,})(.*)|::chathtml(\{.*\})[ \t]*$|([-*_])(?:[ \t]*\4){2,}[ \t]*(?:\r?\n|$))/gm, (line, marker, tail, json, divider) => {
    if (fence) {
      if (marker?.startsWith(fence) && !tail.trim()) fence = '';
      return line;
    }
    if (divider) return '';
    if (marker) {
      if (marker[0] !== '`' || !tail.includes('`')) fence = marker;
      return line;
    }
    try {
      const card = cardReference.safeParse(JSON.parse(json));
      if (!card.success) return line;
      return card.data.title ? `[${label} · ${card.data.title}]` : `[${label}]`;
    } catch {
      return line;
    }
  });
}

function isMonitorNotice(text: string) {
  const header = /^(?:Artideck|Ryugi) monitor: (ryugi-comments|ryugi-choices|ryugi-answers)(?:（用户已撤回提交）)?\r?\n/.exec(text);
  if (!header) return false;
  try {
    const event = JSON.parse(text.split(/\r?\n/, 3)[2]);
    return event?.type === header[1] && typeof event.project === 'string' && typeof event.artifact === 'string';
  } catch {
    return false;
  }
}

export function shareMessages(entries: readonly Entry[], cardLabel = 'Interactive card'): ShareMessage[] {
  const messages: ShareMessage[] = [];
  let lastTurn: string | undefined;
  for (const { item, seqStart: id, turnId } of entries) {
    const previousAnswer = lastTurn === turnId && messages.at(-1)?.role === 'assistant';
    if (item.type === 'tool_call' && previousAnswer) messages.pop();
    if (item.type !== 'user_message' && item.type !== 'assistant_message') continue;
    const role = item.type === 'user_message' ? 'user' : 'assistant';
    const text = (role === 'user' ? item.text : shareAnswer(item.text, cardLabel)).trim();
    if (!text) continue;
    // The host projects streaming chunks into messages, including progress before tool calls.
    if (role === 'assistant' && previousAnswer) messages.pop();
    messages.push({ id, role, text });
    lastTurn = turnId;
  }
  return messages.filter(message => message.role !== 'user' || !isMonitorNotice(message.text));
}

export type ShareSelection = { selected: Set<number>; previous?: Set<number> };

export function selectToEnd(messages: ShareMessage[], index: number, current: ShareSelection): ShareSelection {
  const ids = messages.slice(index).map(message => message.id);
  if (ids.length === current.selected.size && ids.every(id => current.selected.has(id))) return current;
  return { selected: new Set(ids), previous: current.selected };
}

export function latestSelection(messages: ShareMessage[]) {
  const last = messages.at(-1);
  const question = messages.at(-2);
  return new Set(last?.role === 'assistant' && question?.role === 'user'
    ? [question.id, last.id] : last ? [last.id] : []);
}

function escapeText(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

const markdown = new Marked({
  gfm: true,
  breaks: true,
  renderer: {
    html: ({ text }) => /^<br\s*\/?>$/i.test(text) ? '<br>' : escapeText(text),
    hr: () => '',
    image: ({ text }) => escapeText(text),
    link({ tokens, autolink, text }) {
      return `<span class="link">${autolink ? escapeText(text) : this.parser.parseInline(tokens)}</span>`;
    },
    checkbox: ({ checked }) => `<span class="task">${checked ? '☑' : '☐'}</span> `,
  },
});

export function renderMarkdown(text: string) {
  return markdown.parse(text, { async: false });
}
