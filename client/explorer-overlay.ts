import { isPaseoDesktop } from './web';

const handle = '[data-testid="workspace-explorer-sidebar-resize-handle"]';
const dock = `[id^="file-explorer-gesture-host-"]:has(${handle})`;
const pane = '[data-testid="workspace-pane-main"]';
const expanded = 'data-mypaseo-explorer-expanded';
const baseline = '--mypaseo-explorer-baseline';
const allocation = '--mypaseo-explorer-allocation';
const offset = '--mypaseo-explorer-offset';
const settleMs = 250;
const mountKey = Symbol.for('mypaseo.explorer-overlay');
type WindowRoot = typeof globalThis & { [mountKey]?: { owners: number; stop(): void } };
type Expansion = {
  frame: HTMLElement;
  row: HTMLElement;
  original: number;
  originalOuter: number;
  width: number;
  applied?: number;
  closing: boolean;
};

function observeExplorer(): () => void {
  const style = document.createElement('style');
  style.textContent = `
    [${expanded}] {
      --mypaseo-explorer-fill: clamp(0px, calc(100vw - var(${baseline})), var(${allocation}));
      padding-right: var(--mypaseo-explorer-fill);
    }
    ${dock} {
      position: absolute;
      inset: 0 var(${offset}, 0px) 0 auto;
      max-width: 100%;
    }
  `;
  document.head.append(style);

  let active: Expansion | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let frames = new Set<HTMLElement>();

  const clear = () => {
    if (!active) return;
    active.row.removeAttribute(expanded);
    active.row.style.removeProperty(baseline);
    active.row.style.removeProperty(allocation);
    active.row.style.removeProperty(offset);
    active = undefined;
  };

  const appliedWidth = (expansion: Expansion) =>
    expansion.applied ?? Math.max(0, Math.min(expansion.width, window.innerWidth - expansion.original));
  const restoredWidth = (expansion: Expansion) =>
    expansion.applied === undefined ? expansion.originalOuter : window.outerWidth - expansion.applied;

  const update = () => {
    if (active) {
      if (active.closing || (frames.has(active.frame) && active.frame.getBoundingClientRect().width > 0)) return;
      clearTimeout(timer);
      active.closing = true;
      const added = appliedWidth(active);
      active.row.style.setProperty(baseline, `${window.innerWidth - added}px`);
      window.resizeTo(restoredWidth(active), window.outerHeight);
      timer = setTimeout(() => { clear(); update(); }, settleMs);
      return;
    }

    for (const frame of frames) {
      const { width, height } = frame.getBoundingClientRect();
      if (width <= 0 || height <= 0) continue;
      let row = frame.parentElement;
      while (row && !row.querySelector(pane)) row = row.parentElement;
      if (!row || getComputedStyle(row).flexDirection !== 'row') continue;

      const pixels = Math.round(width);
      const original = window.innerWidth;
      row.style.setProperty(baseline, `${original}px`);
      row.style.setProperty(allocation, `${pixels}px`);
      row.style.setProperty(offset, `calc(var(--mypaseo-explorer-fill) - var(${allocation}))`);
      row.setAttribute(expanded, '');
      const expansion: Expansion = { frame, row, original, originalOuter: window.outerWidth, width: pixels, closing: false };
      active = expansion;
      window.resizeTo(expansion.originalOuter + pixels, window.outerHeight);
      timer = setTimeout(() => {
        expansion.applied = appliedWidth(expansion);
        if (expansion.applied < pixels) {
          row.style.setProperty(allocation, `${expansion.applied}px`);
          row.style.setProperty(offset, '0px');
        }
      }, settleMs);
      return;
    }
  };

  const sizes = new ResizeObserver(update);
  const sync = () => {
    const next = new Set(document.querySelectorAll<HTMLElement>(dock));
    for (const frame of frames) if (!next.has(frame)) sizes.unobserve(frame);
    for (const frame of next) if (!frames.has(frame)) sizes.observe(frame);
    frames = next;
    update();
  };
  const mutations = new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node =>
      node instanceof Element && (node.matches(handle) || node.querySelector(handle)),
    ))) sync();
  });
  mutations.observe(document.body, { childList: true, subtree: true });
  sync();

  return () => {
    mutations.disconnect();
    sizes.disconnect();
    clearTimeout(timer);
    if (active && !active.closing) window.resizeTo(restoredWidth(active), window.outerHeight);
    clear();
    style.remove();
  };
}

export function mountExplorerOverlay(): () => void {
  if (!isPaseoDesktop()) return () => {};
  const root = globalThis as WindowRoot;
  const mount = root[mountKey] ??= { owners: 0, stop: observeExplorer() };
  mount.owners++;
  return () => {
    if (--mount.owners === 0) {
      mount.stop();
      delete root[mountKey];
    }
  };
}
