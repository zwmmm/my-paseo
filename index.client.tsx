import type { PluginClientContext } from '@getpaseo/plugin/client';
import { MediaPanel } from './client/media-panel';
import { audioTypes, videoTypes } from './client/media';
import { SettingsScreen } from './client/settings-screen';
import { QuoteMount } from './client/quote-mount';
import { quoteSearch } from './shared/quote-rpc';
import { messages } from './client/i18n';
import { mountDesktopSettings } from './client/desktop-settings';
import { SharePanel } from './client/share-panel';
import { registerShareHeader } from './client/share-mount';

export default function contribute(client: PluginClientContext) {
  const cleanups = [
    client.addSettingsScreen({ id: 'mypaseo', title: 'My Paseo', icon: 'Settings', Component: SettingsScreen }),
    client.addAttachmentSource({ id: 'quote', title: messages.message('quote'), icon: 'Quote', pickerTitle: messages.message('quote'), searchPlaceholder: messages.message('searchQuotes'), search: quoteSearch }),
    client.addComposerItem({ id: 'quote-mount', Component: QuoteMount }),
    mountDesktopSettings(client),
  ];
  if (typeof document !== 'undefined') {
    const title = messages.message('share');
    cleanups.push(
      client.addFilePanel({ id: 'audio', title: messages.message('mediaAudio'), icon: 'Music', files: { extensions: audioTypes }, Component: MediaPanel }),
      client.addFilePanel({ id: 'video', title: messages.message('mediaVideo'), icon: 'Film', files: { extensions: videoTypes }, Component: MediaPanel }),
      client.addAgentPanel({ id: 'share-image', title, icon: 'Camera', Component: SharePanel }),
      registerShareHeader(client, title),
    );
  }
  return () => { for (const cleanup of cleanups) void cleanup(); };
}
