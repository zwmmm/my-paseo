import { isPaseoDesktop } from './web';

const plus = '[data-testid="sidebar-global-new-workspace"]';
const nav = '[data-testid="sidebar-nav-scroll"]';
const button = 'button[aria-label]:is([data-testid="sidebar-sessions"], [data-testid="sidebar-schedules"], [data-testid^="plugin-sidebar-"])';
const action = `${button}:only-child`;
// Paseo's plugin popover wrapper uses display: contents, so its children are the layout items.
const popoverWrapper = 'div[style*="display: contents"]';
const container = `${nav} > div`;
const group = `${container} > div`;
const layoutItem = `:is(${group} > :not(${popoverWrapper}), ${group} > ${popoverWrapper} > *)`;

// In Paseo 0.21 the icon and label are siblings of the pressable's overlay button.
function simpleItem(content: string) {
  const row = (wrapper: string) => {
    const path = `> ${wrapper}div:only-child > ${content} > div:first-child`;
    return `div:has(${path} > svg:only-child):has(${path} + [dir="auto"]:last-child)`;
  };
  return `${layoutItem}:is(${row('')}, ${row('div:only-child > ')})`;
}

const legacyItem = simpleItem(action);
const toolbarItem = simpleItem(`${button}:first-child + div:last-child`);
const placement = 'data-mypaseo-toolbar';
const pinned = `[${placement}="pinned"]`;

// Anchor the original buttons to the plus so focus and popovers keep working.
function pinRows() {
  let anchor: HTMLElement | null = null;
  let rows: HTMLElement[] = [];
  function layout() {
    const actions = anchor?.parentElement;
    const spacer = actions?.previousElementSibling;
    if (!anchor || !actions || !spacer) return;
    const gap = parseFloat(getComputedStyle(actions).columnGap) || 0;
    const step = anchor.getBoundingClientRect().width + gap;
    if (!step) return;
    anchor.style.removeProperty('--mypaseo-space');
    const available = spacer.getBoundingClientRect().width;
    const count = Math.min(rows.length, Math.floor(available / step));
    anchor.style.setProperty('--mypaseo-space', `${count * step}px`);
    rows.forEach((row, index) => {
      row.setAttribute(placement, index < count ? 'pinned' : 'overflow');
      row.style.setProperty('--mypaseo-offset', `${index * step + gap}px`);
    });
  }

  const resize = new ResizeObserver(layout);
  function clear() {
    resize.disconnect();
    anchor?.style.removeProperty('--mypaseo-space');
    for (const row of rows) {
      row.removeAttribute(placement);
      row.style.removeProperty('--mypaseo-offset');
    }
  }
  function update() {
    const next = document.querySelector<HTMLElement>(plus);
    const sidebar = next?.closest(`:has(> ${nav})`);
    const items = Array.from(sidebar?.querySelectorAll<HTMLElement>(toolbarItem) ?? []);
    if (anchor === next && rows.length === items.length && rows.every((row, i) => row === items[i])) return;
    clear();
    anchor = next;
    rows = items;
    if (!anchor || !sidebar || !rows.length) return;
    resize.observe(sidebar);
    resize.observe(anchor);
    layout();
  }

  const target = `${nav}, ${plus}`;
  const observer = new MutationObserver(records => {
    if (records.some(record => (record.target instanceof Element && record.target.closest(nav)) ||
      [...record.addedNodes, ...record.removedNodes].some(node =>
        node instanceof Element && (node.matches(target) || node.querySelector(target)),
      ))) update();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  update();
  return () => { observer.disconnect(); clear(); };
}

export function mountCompactSidebar(): () => void {
  if (!isPaseoDesktop()) return () => {};
  const style = document.createElement('style');
  style.setAttribute('data-mypaseo-compact-sidebar', '');
  style.textContent = `
    ${container}:has(> div ${action}) { container: mypaseo-sidebar / inline-size; }
    ${group}:has(${action}) { display: grid; grid-template-columns: minmax(0, 1fr); }
    @container mypaseo-sidebar (min-width: 144px) {
      ${group}:has(${action}) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @container mypaseo-sidebar (min-width: 288px) {
      ${group}:has(${action}) { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    }
    ${layoutItem} { grid-column: 1 / -1; min-width: 0; }
    ${legacyItem} { grid-column: auto; padding-inline: 4px; }
    ${legacyItem} > div:has(> div > ${action}) { padding-inline: 0; }
    ${legacyItem} ${action} { justify-content: center; padding-inline: 6px; column-gap: 4px; }

    ${plus} { anchor-name: --mypaseo-plus; margin-right: var(--mypaseo-space, 0px); }
    ${nav}:has(${pinned}), ${container}:has(${pinned}), ${group}:has(${pinned}) {
      position: static;
      transform: none;
    }
    ${group}:has([${placement}="overflow"]) {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(26px, 1fr));
    }
    ${layoutItem}[${placement}] { grid-column: auto; order: -1; }
    [${placement}], [${placement}] > div { padding-inline: 0; }
    [${placement}] ${button} + div { justify-content: center; padding: 0; }
    [${placement}] ${button} + div > [dir="auto"] { display: none; }
    ${pinned} {
      position: absolute;
      position-anchor: --mypaseo-plus;
      left: calc(anchor(right) + var(--mypaseo-offset));
      top: anchor(top);
      width: anchor-size(width);
      height: anchor-size(height);
      z-index: 1;
      -webkit-app-region: no-drag;
    }
    ${pinned} > div, ${pinned} > div > div { height: 100%; min-height: 0; }
  `;
  document.head.append(style);
  const stop = CSS.supports('position-anchor: --mypaseo-plus') ? pinRows() : undefined;
  return () => { stop?.(); style.remove(); };
}
