import type { PluginServerContext } from '@getpaseo/plugin/server';
import { nameWorkspace } from './server/namer';
import { desktopPreferences, desktopSettingsUpdates, titleStyleSettings } from './shared/settings';
import { quoteSearch } from './shared/quote-rpc';
import { createMediaSessions } from './server/media-stream';
import { mediaOpen, mediaRead, mediaClose } from './shared/media-rpc';

export default function contribute(server: PluginServerContext) {
  const sessions = createMediaSessions();
  server.handle(mediaOpen, async ({ workspaceId, path, start }, { paseo }) => {
    const workspace = paseo.workspaces.ref(workspaceId);
    const root = workspace.directory ?? (await workspace.refresh())?.workspaceDirectory;
    if (!root) throw Error('Workspace unavailable');
    return sessions.open(root, path, start);
  });
  server.handle(mediaRead, ({ id }) => sessions.read(id));
  server.handle(mediaClose, ({ id }) => sessions.close(id));
  const settings = server.registerSettings(titleStyleSettings);
  server.handle(desktopSettingsUpdates, (_input, { push, signal }) => {
    let receivedUpdate = false;
    const stop = settings.subscribe(state => {
      receivedUpdate = true;
      if (state.status === 'ready') return push(desktopPreferences(state.values));
    });
    signal.addEventListener('abort', () => { void stop(); }, { once: true });
    void settings.read().then(state => {
      if (!receivedUpdate && state.status === 'ready') return push(desktopPreferences(state.values));
    }).catch(error => console.error('[mypaseo] Failed to read desktop settings', error));
  });
  server.handle(quoteSearch, async () => ({ items: [] }));
  const stop = server.on('agent.created', (event, { paseo }) => { void nameWorkspace(paseo, event.agent, Date.now()); });
  return async () => { await stop(); await sessions.dispose(); };
}
