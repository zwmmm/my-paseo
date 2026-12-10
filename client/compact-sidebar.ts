import { isPaseoDesktop } from './web';

const action = 'button[aria-label]:is([data-testid="sidebar-sessions"], [data-testid="sidebar-schedules"], [data-testid^="plugin-sidebar-"]):only-child';
const group = `[data-testid="sidebar-nav-scroll"] > div > div:has(> div > div > ${action})`;
const simpleRow = `div:has(> div:only-child > ${action} > div:first-child > svg:only-child):has(> div > ${action} > div:first-child + [dir="auto"]:last-child)`;
const styleAttribute = 'data-mypaseo-compact-sidebar';

export function mountCompactSidebar(): () => void {
  if (!isPaseoDesktop()) return () => {};
  const style = document.head.querySelector<HTMLStyleElement>(`style[${styleAttribute}]`) ?? document.createElement('style');
  const owners = () => Number(style.getAttribute(styleAttribute) ?? 0);
  style.setAttribute(styleAttribute, String(owners() + 1));

  if (!style.isConnected) {
    style.textContent = `
      ${group} { flex-direction: row; flex-wrap: wrap; }
      ${group} > * { flex: 0 0 100%; }
      ${group} > ${simpleRow} {
        flex: 1 0 auto;
        width: max-content;
        max-width: 100%;
        padding-inline: 4px;
      }
      ${group} > ${simpleRow} > div > ${action} {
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
