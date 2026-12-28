import { useEffect, useRef } from 'react';
import { useComposer, useSettings, useTranslation, type PluginComposer, type PluginComposerItemProps } from '@getpaseo/plugin/client';
import { titleStyleSettings } from '../shared/settings';
import { mountQuote } from './web';
import { messages } from './i18n';

const runtimeKey = Symbol.for('mypaseo.quote.runtime');
type Composers = Map<{ current: HTMLElement | null }, { current: PluginComposer }>;
type QuoteRoot = typeof globalThis & { [runtimeKey]?: { composers: Composers; dispose: () => void } };

function visibleComposer(composers: Composers): PluginComposer | undefined {
  let result: PluginComposer | undefined;
  for (const [marker, ref] of composers) {
    const node = marker.current;
    if (!node) continue;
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
  const markerRef = useRef<HTMLSpanElement | null>(null);
  const settings = useSettings(titleStyleSettings);
  const enabled = settings.status === 'ready' && settings.values.quote.enabled;
  useEffect(() => {
    if (layout.platform !== 'web' || !enabled) return;
    const root = globalThis as QuoteRoot;
    if (!root[runtimeKey]) {
      const composers: Composers = new Map();
      const dispose = mountQuote(() => visibleComposer(composers), theme, { quote, separate });
      root[runtimeKey] = { composers, dispose };
    }
    const runtime = root[runtimeKey];
    runtime.composers.set(markerRef, composerRef);
    return () => {
      runtime.composers.delete(markerRef);
      if (!runtime.composers.size) {
        runtime.dispose();
        delete root[runtimeKey];
      }
    };
  }, [enabled, theme, layout.platform, quote, separate]);
  if (layout.platform !== 'web' || !enabled) return null;
  return <span aria-hidden="true" style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }} ref={markerRef} />;
}
