import { useEffect, useRef } from 'react';
import { useComposers, useSettings, useTranslation, type PluginComposerItemProps } from '@getpaseo/plugin/client';
import { titleStyleSettings } from '../shared/settings';
import { mountQuote } from './web';
import { messages } from './i18n';
export function QuoteMount({ theme, layout }: PluginComposerItemProps) {
  const { t } = useTranslation(messages);
  const quote = t('quote');
  const separate = t('separate');
  const focused = useComposers({ focused: true });
  const settings = useSettings(titleStyleSettings);
  const composer = focused[0];
  const composerRef = useRef(composer);
  composerRef.current = composer;
  const hasComposer = Boolean(composer);
  const enabled = settings.status === 'ready' && settings.values.quote.enabled;
  useEffect(() => {
    if (layout.platform !== 'web' || !hasComposer || !enabled) return;
    return mountQuote(() => composerRef.current, theme, { quote, separate });
  }, [enabled, hasComposer, theme, layout.platform, quote, separate]);
  return null;
}
