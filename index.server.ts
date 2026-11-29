import type { PluginServerContext } from '@getpaseo/plugin/server';
import { nameWorkspace } from './server/namer';
import { titleStyleSettings } from './shared/settings';
import { quoteSearch } from './shared/quote-rpc';
export default function contribute(server: PluginServerContext) {
  server.registerSettings(titleStyleSettings);
  server.handle(quoteSearch, async () => ({ items: [] }));
  return server.on('agent.created', (event, { paseo }) => { void nameWorkspace(paseo, event.agent, Date.now()); });
}
