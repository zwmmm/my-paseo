import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePaseo, useTranslation, type PluginAgentPanelProps } from '@getpaseo/plugin/client';
import { messages } from './i18n';
import { latestSelection, selectToEnd, shareMessages, type ShareMessage, type ShareSelection } from './share';
import { backgrounds, renderShareImage } from './share-image';

export function SharePanel(props: PluginAgentPanelProps) {
  const [refresh, setRefresh] = useState(0);
  return <ShareEditor key={JSON.stringify([props.host.id, props.params.agentId, props.revision, refresh])}
    {...props} refresh={() => setRefresh(n => n + 1)} />;
}

function readFonts() {
  const css = getComputedStyle(document.documentElement);
  const token = (name: string) => css.getPropertyValue(name).trim();
  return {
    sans: token('--paseo-ui-font') || token('--fontFamily-ui') || 'system-ui, sans-serif',
    mono: token('--fontFamily-mono') || 'monospace',
  };
}

function ShareEditor({ params, theme, refresh }: PluginAgentPanelProps & { refresh(): void }) {
  const { t } = useTranslation(messages);
  const paseo = usePaseo();
  const [items, setItems] = useState<ShareMessage[]>([]);
  const [cursor, setCursor] = useState<{ epoch: string; seq: number }>();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [{ selected, previous }, setSelection] = useState<ShareSelection>({ selected: new Set() });
  const [background, setBackground] = useState<keyof typeof backgrounds>('aurora');
  const { colors, fontSize } = theme as typeof theme & { fontSize?: { content: number; code: number; base: number; sm: number } };
  const { content = 15, code = 12, base = 14, sm = 12 } = fontSize ?? {};
  const [{ sans, mono }, setFonts] = useState(readFonts);
  const [dark, setDark] = useState(() => getComputedStyle(document.documentElement).getPropertyValue('--color-scheme').trim() === 'dark');
  const toggleTitle = t(dark ? 'switchToLight' : 'switchToDark');
  const [preview, setPreview] = useState<'choose' | 'loading' | 'tooLong' | 'renderFailed' | 'ready'>('choose');
  const [status, setStatus] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  async function load() {
    setFailed(false);
    setLoading(true);
    try {
      const page = await paseo.agents.ref(params.agentId).timeline.refetch({
        projection: 'projected', direction: cursor ? 'before' : 'tail', cursor, limit: 200, wholeTurns: true,
      });
      if (cursor && page.staleCursor) throw new Error('Stale timeline');
      const batch = shareMessages(page.entries, t('interactiveCard'));
      setItems(previous => cursor ? [...batch, ...previous] : batch);
      if (!cursor) setSelection({ selected: latestSelection(batch) });
      setCursor(page.hasOlder ? page.startCursor ?? undefined : undefined);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, []);
  useLayoutEffect(() => {
    const update = () => setFonts(readFonts());
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });
    return () => observer.disconnect();
  }, [theme]);
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [items.at(-1)?.id]);
  useLayoutEffect(() => {
    setStatus('');
    const chosen = items.filter(item => selected.has(item.id));
    if (!chosen.length) return setPreview('choose');
    let cancelled = false;
    setPreview('loading');
    void renderShareImage(chosen, background, dark, { sans, mono, content, code, base }).then(image => {
      if (cancelled) return;
      if (!image) return setPreview('tooLong');
      const target = canvas.current!;
      target.width = image.naturalWidth;
      target.height = image.naturalHeight;
      target.getContext('2d')!.drawImage(image, 0, 0);
      setPreview('ready');
    }).catch(() => {
      if (!cancelled) setPreview('renderFailed');
    });
    return () => { cancelled = true; };
  }, [items, selected, background, dark, sans, mono, content, code, base]);

  async function save(copy: boolean) {
    try {
      const png = new Promise<Blob>((resolve, reject) =>
        canvas.current!.toBlob(blob => blob ? resolve(blob) : reject(), 'image/png'));
      if (copy) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
        setStatus(t('copied'));
      } else {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(await png);
        link.download = 'paseo-chat.png';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        setStatus('');
      }
    } catch {
      setStatus(t('exportFailed'));
    }
  }

  const allSelected = items.length > 0 && selected.size === items.length;
  const disabled = preview !== 'ready';
  return <div className="mypaseo-share">
    <style>{`
      .mypaseo-share { display:grid; grid-template-columns:minmax(0,36%) minmax(0,1fr); height:100%; min-height:0; flex:1; container-type:size; grid-auto-rows:minmax(0,1fr); color:${colors.foreground}; background:${colors.surface0}; font:${base}px/1.55 var(--paseo-ui-font, system-ui) }
      .mypaseo-share section { display:flex; flex-direction:column; min-width:0; min-height:0 }
      .mypaseo-share header, .mypaseo-share footer { display:flex; align-items:center; flex-wrap:wrap; gap:8px; padding:14px }
      .mypaseo-share strong { margin-right:auto }
      .mypaseo-share button { border:1px solid ${colors.border}; color:inherit; background:${colors.surface1}; border-radius:9px; padding:6px 10px; font:500 ${sm}px var(--paseo-ui-font, system-ui); cursor:pointer }
      .mypaseo-share .swatch { appearance:none; display:grid; place-items:center; box-sizing:border-box; flex:none; width:26px; height:26px; padding:0; border:0; border-radius:50%; cursor:pointer }
      .mypaseo-share button:hover { border-color:${colors.accent} }
      .mypaseo-share button:disabled { opacity:.45; cursor:default }
      .mypaseo-share button.primary { background:${colors.accent}; color:${colors.accentForeground} }
      .mypaseo-share .swatch:focus-visible { outline:2px solid ${colors.accent}; outline-offset:-2px }
      .mypaseo-share .swatch[aria-pressed=true] { outline:2px solid ${colors.accent}; outline-offset:1px }
      .mypaseo-share .scroll { flex:1; overflow:auto; padding:12px; min-height:0; overflow-wrap:anywhere }
      .mypaseo-share .row { position:relative; container-type:inline-size; border:1px solid transparent; margin-bottom:6px; border-radius:12px }
      .mypaseo-share .row label { display:flex; gap:9px; align-items:flex-start; padding:10px; cursor:pointer }
      .mypaseo-share .row:hover, .mypaseo-share .row:has(:checked) { background:${colors.surface2} }
      .mypaseo-share .row:has(:checked) { border-color:${colors.border} }
      .mypaseo-share .range { position:absolute; top:5px; right:6px; display:grid; place-items:center; width:28px; height:28px; padding:0; border:0; background:transparent; color:${colors.foregroundMuted}; opacity:0; pointer-events:none }
      .mypaseo-share .row:hover .range, .mypaseo-share .row:has(:focus-visible) .range { opacity:1; pointer-events:auto }
      .mypaseo-share .range:is(:hover,:focus-visible) { color:${colors.accent}; background:${colors.surface1} }
      .mypaseo-share .range::before { content:attr(aria-label); position:absolute; right:calc(100% + 6px); top:50%; transform:translateY(-50%); width:max-content; max-width:calc(100cqw - 68px); padding:4px 8px; border-radius:6px; background:${colors.foreground}; color:${colors.surface0}; pointer-events:none; visibility:hidden }
      .mypaseo-share .range:focus-visible::before { visibility:visible }
      @media (hover:hover) {
        .mypaseo-share .range:hover::before { visibility:visible }
      }
      @media (pointer:coarse) {
        .mypaseo-share .range { opacity:1; pointer-events:auto; top:0; right:0; width:40px; height:40px }
        .mypaseo-share .row small { min-height:26px }
      }
      .mypaseo-share input { accent-color:${colors.accent}; cursor:pointer }
      .mypaseo-share small { display:block; color:${colors.foregroundMuted}; margin-bottom:4px }
      .mypaseo-share .excerpt { font-size:${content}px; display:-webkit-box; -webkit-line-clamp:4; -webkit-box-orient:vertical; overflow:hidden; white-space:pre-wrap }
      .mypaseo-share canvas { width:100%; max-width:560px; margin:auto; border-radius:10px }
      @container (width < 620px) {
        .mypaseo-share section { grid-column:1/-1 }
        .mypaseo-share header, .mypaseo-share footer { padding:8px }
      }
    `}</style>
    <section>
      <header>
        <strong>{t('choose')}</strong>
        <button onClick={refresh}>{t('refresh')}</button>
        <button disabled={!items.length} onClick={() => setSelection({ selected: new Set(allSelected ? [] : items.map(m => m.id)) })}>
          {t(allSelected ? 'none' : 'all')}
        </button>
      </header>
      <div className="scroll" ref={list}>
        {loading ? t('loading') : failed ? <button onClick={load}>{t('loadFailed')} · {t('retry')}</button>
          : cursor ? <button onClick={load}>{t('older')}</button> : !items.length && t('noMessages')}
        {items.map(({ id, role, text }, index) =>
          <div key={id} className="row">
            <label>
              <input type="checkbox" checked={selected.has(id)} onChange={() => {
                const next = new Set(selected);
                if (next.has(id)) next.delete(id); else next.add(id);
                setSelection({ selected: next });
              }} />
              <span><small>{role === 'user' ? t('you') : 'AI'}</small><span className="excerpt">{text}</span></span>
            </label>
            {index < items.length - 1 && <button type="button" className="range"
              aria-label={t('selectToEnd', { total: items.length - index })}
              onClick={() => setSelection(current => selectToEnd(items, index, current))}>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m3 6 2 2 4-4M13 6h8M3 16l2 2 4-4M13 16h8" />
              </svg>
            </button>}
          </div>)}
      </div>
    </section>
    <section style={{ background: colors.surface1 }}>
      <header>
        <strong>{t('preview')}</strong>
        {(Object.keys(backgrounds) as (keyof typeof backgrounds)[]).map(key =>
          <button className="swatch" key={key} title={t(key)} aria-label={t(key)} aria-pressed={key === background}
            style={{ background: `linear-gradient(135deg,${backgrounds[key]})` }}
            onClick={() => setBackground(key)} />)}
        <button className="swatch" title={toggleTitle} aria-label={toggleTitle}
          style={{ background: dark ? '#363946' : '#fff', color: dark ? '#fff' : '#363946' }}
          onClick={() => setDark(value => !value)}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {dark ? <path d="M20.9 13.35A9 9 0 0 1 10.65 3.1a9 9 0 1 0 10.25 10.25Z" /> : <>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
            </>}
          </svg>
        </button>
      </header>
      <div className="scroll" style={{ textAlign: 'center' }}>
        {disabled && t(preview)}
        <canvas ref={canvas} aria-label={t('preview')} style={{ display: disabled ? 'none' : 'block' }} />
      </div>
      <footer>
        <strong role="status">{status || t('selected', { total: selected.size })}</strong>
        {previous && <button onClick={() => setSelection({ selected: previous })}>{t('undo')}</button>}
        <button disabled={disabled} onClick={() => save(true)}>{t('copyImage')}</button>
        <button disabled={disabled} className="primary" onClick={() => save(false)}>{t('download')}</button>
      </footer>
    </section>
  </div>;
}
