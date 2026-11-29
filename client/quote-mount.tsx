import { useEffect } from 'react';
import { useComposer, useComposers, useSettings, type PluginComposerItemProps } from '@getpaseo/plugin/client';
import { titleStyleSettings } from '../shared/settings';
import { mountQuote } from './web';
export function QuoteMount({ theme, layout }: PluginComposerItemProps) {
  const composer = useComposer();
  const focused = useComposers({ focused: true });
  const settings = useSettings(titleStyleSettings);
  const active = focused.includes(composer);
  const enabled = settings.status === 'ready' && settings.values.quote.enabled;
  useEffect(() => {
    if (layout.platform !== 'web' || !active || !enabled) return;
    return mountQuote(composer, theme);
  }, [active, enabled, composer, theme, layout.platform]);
  return null;
}
