import { isPaseoDesktop } from './web';

const action = 'button[aria-label]:is([data-testid="sidebar-sessions"], [data-testid="sidebar-schedules"], [data-testid^="plugin-sidebar-"]):only-child';
// Paseo's plugin popover wrapper uses display: contents, so its children are the layout items.
const popoverWrapper = 'div[style*="display: contents"]';
const container = '[data-testid="sidebar-nav-scroll"] > div';
const group = `${container} > div:has(${action})`;
const layoutItem = `:is(${group} > :not(${popoverWrapper}), ${group} > ${popoverWrapper} > *)`;
const simpleRow = (wrapper = '') => `div:has(> ${wrapper}div:only-child > ${action} > div:first-child > svg:only-child):has(> ${wrapper}div > ${action} > div:first-child + [dir="auto"]:last-child)`;
const row = simpleRow();
const compactItem = `${layoutItem}:is(${row}, ${simpleRow('div:only-child > ')})`;
const styleAttribute = 'data-mypaseo-compact-sidebar';

export function mountCompactSidebar(): () => void {
  if (!isPaseoDesktop()) return () => {};
  const style = document.head.querySelector<HTMLStyleElement>(`style[${styleAttribute}]`) ?? document.createElement('style');
  const owners = () => Number(style.getAttribute(styleAttribute) ?? 0);
  style.setAttribute(styleAttribute, String(owners() + 1));

  if (!style.isConnected) {
    style.textContent = `
      ${container}:has(> div ${action}) { container: mypaseo-sidebar / inline-size; }
      ${group} { display: grid; grid-template-columns: minmax(0, 1fr); }
      @container mypaseo-sidebar (min-width: 144px) {
        ${group} { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @container mypaseo-sidebar (min-width: 288px) {
        ${group} { grid-template-columns: repeat(4, minmax(0, 1fr)); }
      }
      ${layoutItem} { grid-column: 1 / -1; min-width: 0; }
      ${compactItem} {
        grid-column: auto;
        padding-inline: 4px;
      }
      ${compactItem} > ${row} {
        padding-inline: 0;
      }
      ${compactItem} ${action} {
        justify-content: center;
        padding-inline: 6px;
        column-gap: 4px;
      }
    `;
    document.head.append(style);
  }

  return () => {
    const remaining = owners() - 1;
    if (remaining === 0) style.remove();
    else style.setAttribute(styleAttribute, String(remaining));
  };
}
