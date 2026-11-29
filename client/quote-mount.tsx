import { useEffect, useRef } from 'react';
import { useComposer, useSettings, useTranslation, type PluginComposer, type PluginComposerItemProps } from '@getpaseo/plugin/client';
import { titleStyleSettings } from '../shared/settings';
import { mountQuote } from './web';
import { messages } from './i18n';

const composers = new Map<HTMLElement, { current: PluginComposer }>();
let mounts = 0;
let dispose: (() => void) | undefined;

function visibleComposer(): PluginComposer | undefined {
  let result: PluginComposer | undefined;
  for (const [node, ref] of composers) {
    const visible = Array.from(node.getClientRects()).some(rect => rect.right > 0 && rect.bottom > 0 && rect.left < innerWidth && rect.top < innerHeight);
    if (!visible) continue;
    if (result) return undefined;
    result = ref.current;
  }
  return result;
}

export function QuoteMount({ theme, layout }: PluginComposerItemProps) {
  const { t } = useTranslation(messages);
  const quote = t('quote');
  const separate = t('separate');
  const composer = useComposer();
  const composerRef = useRef(composer);
  composerRef.current = composer;
  const markerRef = useRef<HTMLElement | null>(null);
  const settings = useSettings(titleStyleSettings);
  const enabled = settings.status === 'ready' && settings.values.quote.enabled;
  useEffect(() => {
    if (layout.platform !== 'web' || !enabled) return;
    if (mounts++ === 0) dispose = mountQuote(visibleComposer, theme, { quote, separate });
    return () => {
      if (--mounts === 0) { dispose?.(); dispose = undefined; }
    };
  }, [enabled, theme, layout.platform, quote, separate]);
  if (layout.platform !== 'web' || !enabled) return null;
  return <span aria-hidden="true" style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }} ref={node => {
    if (markerRef.current) composers.delete(markerRef.current);
    markerRef.current = node;
    if (node) composers.set(node, composerRef);
  }} />;
}
