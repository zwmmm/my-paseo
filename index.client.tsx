import type { PluginClientContext } from '@getpaseo/plugin/client';
import { SettingsScreen } from './client/settings-screen';
import { QuoteMount } from './client/quote-mount';
import { quoteSearch } from './shared/quote-rpc';
export default function contribute(client: PluginClientContext) {
  const cleanups = [
    client.addSettingsScreen({ id: 'mypaseo', title: 'My Paseo', icon: 'Settings', Component: SettingsScreen }),
    client.addAttachmentSource({ id: 'quote', title: '引用', icon: 'Quote', pickerTitle: '引用', searchPlaceholder: '搜索引用', search: quoteSearch }),
    client.addComposerItem({ id: 'quote-mount', Component: QuoteMount }),
  ];
  return () => { for (const cleanup of cleanups) void cleanup(); };
}
