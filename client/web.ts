import type { PluginComposer } from '@getpaseo/plugin/client';
import type { PluginTheme } from '@getpaseo/plugin';

export function isPaseoDesktop(): boolean {
  return typeof window !== 'undefined' && 'paseoDesktop' in window;
}

const MESSAGE = '[data-testid="assistant-message"], [data-testid="user-message"], [data-message-id], [data-bcselection]';
const INTERACTIVE = 'button, input, textarea, [contenteditable="true"]';
const rootKey = Symbol.for('mypaseo.quote.controller');
type Root = typeof globalThis & { [rootKey]?: () => void };

export function mountQuote(getComposer: () => PluginComposer | undefined, theme: PluginTheme, labels: { quote: string; separate: string }): () => void {
  const root = globalThis as Root;
  root[rootKey]?.();
  const host = document.createElement('div');
  host.setAttribute('popover', 'manual');
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `:host{all:initial;position:fixed;margin:0;padding:0;border:0;background:transparent;overflow:visible}:host(:not(:popover-open)){display:none}button{font:500 13px system-ui;display:flex;gap:6px;align-items:center;border:1px solid ${theme.colors.border};border-radius:999px;background:${theme.colors.surface2};color:${theme.colors.foreground};padding:7px 11px;box-shadow:0 4px 18px #0003;cursor:pointer;white-space:nowrap}`;
  const button = document.createElement('button');
  shadow.append(style, button);
  document.body.append(host);
  let text = '';
  let cross = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let dismissed: { start: Node; startOffset: number; end: Node; endOffset: number } | null = null;
  const hide = () => { if (host.matches(':popover-open')) host.hidePopover(); };
  const element = (node: Node | null): Element | null => node instanceof Element ? node : node?.parentElement ?? null;
  const update = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) { dismissed = null; return hide(); }
    const range = selection.getRangeAt(0);
    if (dismissed && dismissed.start === range.startContainer && dismissed.startOffset === range.startOffset && dismissed.end === range.endContainer && dismissed.endOffset === range.endOffset) return hide();
    dismissed = null;
    const start = element(range.startContainer), end = element(range.endContainer);
    const scroll = start?.closest('[data-testid="agent-chat-scroll"]');
    const startMessage = start?.closest(MESSAGE), endMessage = end?.closest(MESSAGE);
    const value = selection.toString();
    if (!scroll || !scroll.getClientRects().length || !scroll.contains(end) || !startMessage || !endMessage || start?.closest(INTERACTIVE) || end?.closest(INTERACTIVE) || !value.trim() || value.length > 50000) return hide();
    let visibleChats = 0;
    for (const node of document.querySelectorAll('[data-testid="agent-chat-scroll"]')) {
      if (node.getClientRects().length && ++visibleChats > 1) return hide();
    }
    cross = startMessage !== endMessage;
    const viewport = window.visualViewport;
    const bounds = scroll.getBoundingClientRect();
    const left = Math.max(bounds.left, viewport?.offsetLeft ?? 0);
    const top = Math.max(bounds.top, viewport?.offsetTop ?? 0);
    const right = Math.min(bounds.right, viewport ? viewport.offsetLeft + viewport.width : innerWidth);
    const bottom = Math.min(bounds.bottom, viewport ? viewport.offsetTop + viewport.height : innerHeight);
    const rects = Array.from(range.getClientRects()).filter(r => r.width > 0 && r.height > 0 && r.bottom > top && r.top < bottom && r.right > left && r.left < right);
    if (!rects.length) return hide();
    const first = rects[0], last = rects[rects.length - 1];
    text = value;
    const code = start?.closest('pre, code');
    if (!cross && code && code === end?.closest('pre, code')) text = `\`\`\`\n${value}\n\`\`\``;
    button.textContent = cross ? labels.separate : `❞ ${labels.quote}`;
    if (!host.matches(':popover-open')) host.showPopover();
    const width = host.offsetWidth || 130;
    const height = host.offsetHeight || 34;
    const anchorLeft = Math.max(left, first.left);
    const anchorRight = Math.min(right, first.right);
    host.style.left = `${Math.max(8, Math.min(innerWidth - width - 8, (anchorLeft + anchorRight - width) / 2))}px`;
    const above = Math.max(top, first.top) - height - 8;
    host.style.top = `${above >= top ? above : Math.min(innerHeight - height - 8, Math.min(last.bottom, bottom) + 8)}px`;
  };
  const schedule = () => { clearTimeout(timer); timer = setTimeout(update, 0); };
  const dismiss = () => {
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed && selection.rangeCount) {
      const range = selection.getRangeAt(0);
      dismissed = { start: range.startContainer, startOffset: range.startOffset, end: range.endContainer, endOffset: range.endOffset };
    }
    clearTimeout(timer);
    hide();
  };
  const pointerDown = (event: PointerEvent) => {
    if (!event.composedPath().includes(host)) dismiss();
  };
  const key = (event: KeyboardEvent) => { if (event.key === 'Escape') dismiss(); };
  const click = () => {
    const composer = getComposer();
    if (cross || !composer) return;
    const id = crypto.randomUUID();
    const summary = Array.from(text.replace(/\s+/g, ' ').trim());
    composer.addAttachment({ sourceId: 'quote', item: { id, identifier: '❞', title: summary.slice(0, 24).join('') + (summary.length > 24 ? '…' : ''), url: `https://paseo.sh/quote/${id}`, text, resourceType: 'quote' } });
    dismiss();
    void composer.focus();
  };
  const prevent = (event: Event) => event.preventDefault();
  button.addEventListener('pointerdown', prevent);
  button.addEventListener('mousedown', prevent);
  button.addEventListener('click', click);
  document.addEventListener('pointerdown', pointerDown, true);
  document.addEventListener('selectionchange', schedule);
  document.addEventListener('keydown', key);
  window.addEventListener('scroll', schedule, true);
  window.addEventListener('resize', schedule);
  const dispose = () => {
    clearTimeout(timer);
    document.removeEventListener('pointerdown', pointerDown, true);
    document.removeEventListener('selectionchange', schedule);
    document.removeEventListener('keydown', key);
    window.removeEventListener('scroll', schedule, true);
    window.removeEventListener('resize', schedule);
    host.remove();
    if (root[rootKey] === dispose) delete root[rootKey];
  };
  root[rootKey] = dispose;
  return dispose;
}
