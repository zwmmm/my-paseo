import type { PluginServerContext } from '@getpaseo/plugin/server';
import { nameWorkspace } from './server/namer';
import { desktopPreferences, desktopSettingsUpdates, titleStyleSettings } from './shared/settings';
import { quoteSearch } from './shared/quote-rpc';
export default function contribute(server: PluginServerContext) {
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
  return server.on('agent.created', (event, { paseo }) => { void nameWorkspace(paseo, event.agent, Date.now()); });
}
