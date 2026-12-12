import type { PluginClientContext } from '@getpaseo/plugin/client';
import { desktopSettingsUpdates, type DesktopPreferences } from '../shared/settings';
import { mountCompactSidebar } from './compact-sidebar';
import { mountExplorerOverlay } from './explorer-overlay';
import { isPaseoDesktop } from './web';

const runtimeKey = Symbol.for('mypaseo.desktop-settings');
type DesktopRuntime = ReturnType<typeof createDesktopRuntime> & { owners: number };
type DesktopRoot = typeof globalThis & { [runtimeKey]?: DesktopRuntime };

function createDesktopRuntime(navigation: EventTarget) {
  const hosts = new Map<string, DesktopPreferences>();
  const terminalStyle = document.createElement('style');
  let lastHost: string | undefined;
  let stopCompact: (() => void) | undefined;
  let stopExplorer: (() => void) | undefined;

  const update = () => {
    const currentHost = window.location.pathname.match(/^\/h\/[^/]+/)?.[0];
    if (currentHost) lastHost = currentHost;
    const preferences = lastHost ? hosts.get(lastHost) : hosts.values().next().value;
    if (preferences?.compactSidebarEnabled) stopCompact ??= mountCompactSidebar();
    else {
      stopCompact?.();
      stopCompact = undefined;
    }
    if (currentHost && preferences?.explorerExpansionEnabled) stopExplorer ??= mountExplorerOverlay();
    else {
      stopExplorer?.();
      stopExplorer = undefined;
    }
    const padding = currentHost ? preferences?.terminalPadding : 0;
    if (padding) {
      const rule = `[data-terminal-scrollbar-root="true"] { box-sizing: border-box; padding: ${padding}px; }`;
      if (terminalStyle.textContent !== rule) terminalStyle.textContent = rule;
      if (!terminalStyle.isConnected) document.head.append(terminalStyle);
    } else {
      terminalStyle.remove();
    }
  };

  navigation.addEventListener('currententrychange', update);
  return {
    set(host: string, preferences: DesktopPreferences | undefined) {
      if (preferences) hosts.set(host, preferences);
      else hosts.delete(host);
      update();
    },
    stop() {
      navigation.removeEventListener('currententrychange', update);
      stopCompact?.();
      stopExplorer?.();
      terminalStyle.remove();
    },
  };
}

export function mountDesktopSettings(client: PluginClientContext): () => void {
  if (!isPaseoDesktop()) return () => {};
  if (!('navigation' in window) || !(window.navigation instanceof EventTarget)) return () => {};
  const root = globalThis as DesktopRoot;
  const runtime = root[runtimeKey] ??= { ...createDesktopRuntime(window.navigation), owners: 0 };
  runtime.owners++;
  const lifetime = new AbortController();
  let hostPath: string | undefined;
  let preferences: DesktopPreferences | undefined;
  const update = () => {
    if (hostPath && !lifetime.signal.aborted) runtime.set(hostPath, preferences);
  };
  const subscription = client.subscribe(desktopSettingsUpdates, {}, value => {
    preferences = value;
    if (hostPath) return update();
    // Paseo replays settings on reconnect, including after an interrupted host lookup.
    void client.paseo.hosts.list().then(({ self }) => {
      hostPath = `/h/${encodeURIComponent(self.serverId)}`;
      update();
    }).catch(error => console.error('[mypaseo] Failed to identify the desktop host', error));
  }, {
    signal: lifetime.signal,
    onClosed: () => {
      preferences = undefined;
      update();
    },
  });
  void subscription.ready.catch(() => {});
  return () => {
    lifetime.abort();
    if (hostPath) runtime.set(hostPath, undefined);
    if (--runtime.owners === 0) {
      runtime.stop();
      delete root[runtimeKey];
    }
  };
}
