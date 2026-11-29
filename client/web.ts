import type { PluginComposer } from '@getpaseo/plugin/client';
import type { PluginTheme } from '@getpaseo/plugin';

const MESSAGE = '[data-testid="assistant-message"], [data-testid="user-message"], [data-message-id], [data-bcselection]';
const INTERACTIVE = 'button, input, textarea, [contenteditable="true"]';
const rootKey = Symbol.for('mypaseo.quote.controller');
type Root = typeof globalThis & { [rootKey]?: () => void };

export function mountQuote(composer: PluginComposer, theme: PluginTheme, labels: { quote: string; separate: string }): () => void {
  const root = globalThis as Root;
  root[rootKey]?.();
  const host = document.createElement('div');
  host.setAttribute('popover', 'manual');
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `:host{all:initial;position:fixed;margin:0;padding:0;border:0;background:transparent;overflow:visible}button{font:500 13px system-ui;display:flex;gap:6px;align-items:center;border:1px solid ${theme.colors.border};border-radius:999px;background:${theme.colors.surface2};color:${theme.colors.foreground};padding:7px 11px;box-shadow:0 4px 18px #0003;cursor:pointer;white-space:nowrap}`;
  const button = document.createElement('button');
  shadow.append(style, button);
  document.body.append(host);
  let text = '';
  let cross = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const hide = () => { if (host.matches(':popover-open')) host.hidePopover(); };
  const element = (node: Node | null): Element | null => node instanceof Element ? node : node?.parentElement ?? null;
  const update = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return hide();
    const range = selection.getRangeAt(0);
    const start = element(range.startContainer), end = element(range.endContainer);
    const scroll = start?.closest('[data-testid="agent-chat-scroll"]');
    const visibleChats = Array.from(document.querySelectorAll('[data-testid="agent-chat-scroll"]')).filter(node => node.getClientRects().length > 0);
    if (visibleChats.length !== 1) return hide();
    const startMessage = start?.closest(MESSAGE), endMessage = end?.closest(MESSAGE);
    const value = selection.toString();
    if (!scroll || !scroll.getClientRects().length || !scroll.contains(end) || !startMessage || !endMessage || start?.closest(INTERACTIVE) || end?.closest(INTERACTIVE) || !value.trim() || value.length > 50000) return hide();
    cross = startMessage !== endMessage;
    const rect = Array.from(range.getClientRects()).find(r => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth);
    if (!rect) return hide();
    text = value;
    if (!cross && start?.closest('pre') && start.closest('pre') === end?.closest('pre')) text = `\`\`\`\n${value}\n\`\`\``;
    button.textContent = cross ? labels.separate : `❞ ${labels.quote}`;
    host.style.left = `${Math.max(8, Math.min(innerWidth - 130, rect.left + rect.width / 2 - 40))}px`;
    host.style.top = `${Math.max(8, rect.top - 42)}px`;
    if (!host.matches(':popover-open')) host.showPopover();
  };
  const schedule = () => { clearTimeout(timer); timer = setTimeout(update, 0); };
  const pointerDown = (event: PointerEvent) => {
    if (!event.composedPath().includes(host)) { clearTimeout(timer); hide(); }
  };
  const key = (event: KeyboardEvent) => { if (event.key === 'Escape') hide(); };
  const click = () => {
    if (cross) return;
    const id = crypto.randomUUID();
    const summary = Array.from(text.replace(/\s+/g, ' ').trim());
    composer.addAttachment({ sourceId: 'quote', item: { id, identifier: '❞', title: summary.slice(0, 24).join('') + (summary.length > 24 ? '…' : ''), url: `https://paseo.sh/quote/${id}`, text, resourceType: 'quote' } });
    hide();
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
