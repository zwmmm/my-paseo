import type { PluginClientContext } from '@getpaseo/plugin/client';
import { terminalPaddingUpdates } from '../shared/settings';
import { isPaseoDesktop } from './web';

export function mountTerminalPadding(client: PluginClientContext): () => void {
  if (!isPaseoDesktop()) return () => {};
  if (!('navigation' in window) || !(window.navigation instanceof EventTarget)) return () => {};
  const navigation = window.navigation;
  const lifetime = new AbortController();
  const style = document.createElement('style');
  let hostPath: string | undefined;
  let padding = 0;
  const updateStyle = () => {
    const path = window.location.pathname;
    if (!hostPath || padding === 0 || (path !== hostPath && !path.startsWith(`${hostPath}/`))) {
      style.remove();
      return;
    }
    const rule = `[data-terminal-scrollbar-root="true"] { box-sizing: border-box; padding: ${padding}px; }`;
    if (style.textContent !== rule) style.textContent = rule;
    if (!style.isConnected) document.head.append(style);
  };
  navigation.addEventListener('currententrychange', updateStyle, { signal: lifetime.signal });
  void client.paseo.hosts.list().then(({ self }) => {
    if (lifetime.signal.aborted) return;
    hostPath = `/h/${encodeURIComponent(self.serverId)}`;
    updateStyle();
  }).catch(error => console.error('[mypaseo] Failed to identify the terminal host', error));
  const subscription = client.subscribe(terminalPaddingUpdates, {}, value => {
    padding = value;
    updateStyle();
  }, {
    signal: lifetime.signal,
    onClosed: () => {
      padding = 0;
      updateStyle();
    },
  });
  void subscription.ready.catch(() => {});
  return () => {
    lifetime.abort();
    style.remove();
  };
}
