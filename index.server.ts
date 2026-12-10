import type { PluginServerContext } from '@getpaseo/plugin/server';
import { nameWorkspace } from './server/namer';
import { terminalPaddingUpdates, titleStyleSettings } from './shared/settings';
import { quoteSearch } from './shared/quote-rpc';
export default function contribute(server: PluginServerContext) {
  const settings = server.registerSettings(titleStyleSettings);
  server.handle(terminalPaddingUpdates, (_input, { push, signal }) => {
    let receivedUpdate = false;
    const stop = settings.subscribe(state => {
      receivedUpdate = true;
      return push(state.status === 'ready' ? state.values.terminalPadding : 0);
    });
    signal.addEventListener('abort', () => { void stop(); }, { once: true });
    void settings.read().then(state => {
      if (!receivedUpdate) return push(state.status === 'ready' ? state.values.terminalPadding : 0);
    }).catch(error => console.error('[mypaseo] Failed to read terminal padding', error));
  });
  server.handle(quoteSearch, async () => ({ items: [] }));
  return server.on('agent.created', (event, { paseo }) => { void nameWorkspace(paseo, event.agent, Date.now()); });
}
