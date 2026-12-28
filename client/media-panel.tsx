import { memo, useCallback, useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { useRpc, useTranslation, type PluginFilePanelProps } from '@getpaseo/plugin/client';
import { messages } from './i18n';
import { canAnalyse, clock, nextSpeed, peaks, tide, videoTypes } from './media';
import { streamInto } from './media-buffer';
import { mediaOpen, mediaRead, mediaClose } from '../shared/media-rpc';
import { playerCss } from './media-style';

const icons = {
  play: 'M6 4L20 12 6 20Z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  sound: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q6 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  full: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  exit: 'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4',
  loop: 'M17 2l4 4-4 4M21 6H8Q3 6 3 12M7 22l-4-4 4-4M3 18h13q5 0 5-6',
};

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill={name === 'play' || name === 'pause' ? 'currentColor' : 'none'}
    >
      <path d={icons[name]} />
    </svg>
  );
}

type Props = PluginFilePanelProps;
export function MediaPanel(props: Props) {
  const { file } = props;
  const [version, refresh] = useState(0);
  useEffect(() => file.watch(() => refresh((n) => n + 1)), [file]);
  return <FileVersion {...props} key={props.workspaceId + ':' + file.path + ':' + version} />;
}

function FileVersion(props: Props) {
  const { file, theme } = props;
  const { t } = useTranslation(messages);
  const [fallback, setFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  if ((file.size > 0 && file.size < 8 * 1024 ** 2) || fallback) return <WholeFile {...props} />;
  if (failed || typeof MediaSource === 'undefined' || file.extension === 'wav') {
    return (
      <div role="status" style={{ color: theme.colors.foreground, padding: 16 }}>
        <p>{t('mediaNoStream')}</p>
        <button
          style={{
            font: 'inherit',
            background: theme.colors.accent,
            color: theme.colors.accentForeground,
            border: 0,
            padding: 10,
            borderRadius: 9,
            cursor: 'pointer',
          }}
          onClick={() => setFallback(true)}
        >
          {t('mediaWhole')} ({Math.ceil(file.size / 1024 ** 2)} MiB)
        </button>
      </div>
    );
  }
  return <Player {...props} failStream={setFailed} />;
}

function WholeFile(props: Props) {
  const { t } = useTranslation(messages);
  const [source, setSource] = useState<string>();
  const [failed, setFailed] = useState(false);
  // MediaPanel watches changes and reselects the transport before reading a new version.
  useEffect(() => {
    let active = true;
    void props.file.url().then(
      (url) => {
        if (active) setSource(url);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [props.file]);
  if (!source) {
    const { surface0, foregroundMuted, accent } = props.theme.colors;
    return (
      <div
        className="myp-media pending"
        role="status"
        style={{ '--base': surface0, '--ink': foregroundMuted, '--accent': accent } as CSSProperties}
      >
        <style>{playerCss}</style>
        {!failed && <span className="levels" aria-hidden="true"><i /><i /><i /><i /><i /></span>}
        {failed ? t('mediaError') : t('loading')}
      </div>
    );
  }
  return <Player key={source} {...props} url={source} />;
}

const Wave = memo(function Wave({
  url,
  duration,
  file,
  media,
}: Pick<Props, 'file'> & {
  url?: string;
  duration: number;
  media: RefObject<HTMLMediaElement | null>;
}) {
  const { t } = useTranslation(messages);
  const [path, setPath] = useState<string | null>(null);
  const size = file.size;
  useEffect(() => {
    if (!duration) return;
    if (!url || !canAnalyse(duration, size) || typeof OfflineAudioContext === 'undefined') {
      setPath('');
      return;
    }
    const abort = new AbortController();
    async function analyse(url: string) {
      const response = await fetch(url, { signal: abort.signal });
      if (!response.ok) throw Error();
      const bytes = await response.arrayBuffer();
      if (abort.signal.aborted) return;
      const buffer = await new OfflineAudioContext(1, 1, 8000).decodeAudioData(bytes);
      if (abort.signal.aborted) return;
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
      setPath(tide(peaks(channels)));
    }
    void analyse(url).catch(() => {
      if (!abort.signal.aborted) setPath('');
    });
    return () => abort.abort();
  }, [url, duration, size]);
  return (
    <article>
      <h2 title={file.name}>{file.name.replace(/\.[^.]+$/, '')}</h2>
      <small>
        {file.extension.toUpperCase()}　·　{(size / 1024 ** 2).toFixed(1)} MB　·　{clock(duration)}
      </small>
      {path ? (
        <div
          className="wave"
          aria-hidden="true"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            if (media.current)
              media.current.currentTime =
                duration * Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          }}
        >
          {[false, true].map((played) => (
            <svg key={String(played)} viewBox="0 0 500 130" preserveAspectRatio="none">
              <path d={path} stroke="currentColor" strokeWidth=".8" fill="none" />
            </svg>
          ))}
        </div>
      ) : (
        <p>{path === null ? t('mediaPreparing') : t('mediaMissing')}</p>
      )}
    </article>
  );
});

function Player({
  file,
  theme,
  url,
  workspaceId,
  failStream,
}: Props & { url?: string; failStream?: (v: boolean) => void }) {
  const open = useRpc(mediaOpen),
    read = useRpc(mediaRead),
    close = useRpc(mediaClose);
  const { t } = useTranslation(messages);
  const panel = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLMediaElement | null>(null);
  const attach = useCallback((el: HTMLMediaElement | null) => {
    media.current = el;
  }, []);
  useEffect(() => {
    if (url || !failStream) return;
    try {
      return streamInto(
        media.current!,
        {
          open: (start) => open({ workspaceId, path: file.path, start }),
          read: (id) => read({ id }),
          close: (id) => close({ id }),
        },
        () => failStream(true),
      );
    } catch {
      failStream(true);
    }
  }, [workspaceId, file.path, url, open, read, close, failStream]);
  const video = videoTypes.includes(file.extension);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState(false);
  const [full, setFull] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(false);
  useEffect(() => {
    const el = media.current!;
    const update = () => setFull(document.fullscreenElement === panel.current);
    document.addEventListener('fullscreenchange', update);
    return () => {
      document.removeEventListener('fullscreenchange', update);
      el.pause();
    };
  }, []);
  async function toggle() {
    const el = media.current!;
    setNotice(false);
    if (!el.paused) return el.pause();
    try {
      await el.play();
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(true);
    }
  }
  async function fullscreen() {
    setNotice(false);
    try {
      if (full) await document.exitFullscreen();
      else await panel.current!.requestFullscreen();
    } catch {
      setNotice(true);
    }
  }
  const colors = theme.colors;
  const sizes = (theme as typeof theme & { fontSize?: Record<string, number> }).fontSize;
  const style = {
    '--base': colors.surface0,
    '--bar': colors.surface1,
    '--raised': colors.surface2,
    '--ink': colors.foreground,
    '--muted': colors.foregroundMuted,
    '--edge': colors.border,
    '--accent': colors.accent,
    '--on': colors.accentForeground,
    '--pos': (duration ? Math.min(100, (100 * time) / duration) : 0) + '%',
    fontSize: sizes?.base ?? 'inherit',
    '--small': sizes ? sizes.sm + 'px' : '.86em',
    '--code': sizes ? sizes.code + 'px' : '.86em',
    '--title': sizes ? sizes['2xl'] + 'px' : '1.8em',
  } as CSSProperties;
  const events = {
    src: url,
    preload: 'metadata',
    onError: () => (failStream ? failStream(true) : setError(true)),
    onDurationChange: () => {
      const d = media.current?.duration;
      setDuration(d && Number.isFinite(d) ? d : 0);
    },
    onTimeUpdate: () => setTime(media.current?.currentTime ?? 0),
    onPlay: () => {
      setPlaying(true);
      setError(false);
    },
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
  };
  const playLabel = t(playing ? 'mediaPause' : 'mediaPlay');
  const muteLabel = t(muted ? 'mediaUnmute' : 'mediaMute');
  const lastLabel = video ? t(full ? 'mediaExit' : 'mediaFull') : t('mediaLoop');
  return (
    <div className="myp-media" ref={panel} style={style}>
      <style>{playerCss}</style>
      <div className={video ? 'screen' : 'track'}>
        {video ? (
          <video {...events} playsInline ref={attach} onClick={toggle} />
        ) : (
          <>
            <audio {...events} ref={attach} />
            {!error && <Wave media={media} url={url} duration={duration} file={file} />}
          </>
        )}
        {(error || notice) && <div role="alert">{t(error ? 'mediaError' : 'mediaNoFull')}</div>}
      </div>
      <div className="controls">
        <button className="primary" title={playLabel} aria-label={playLabel} onClick={toggle}>
          <Icon name={playing ? 'pause' : 'play'} />
        </button>
        <time>{clock(time)}</time>
        <input
          aria-label={t('mediaSeek')}
          aria-valuetext={clock(time)}
          type="range"
          min={0}
          max={duration || 1}
          value={Math.min(time, duration)}
          step={0.1}
          disabled={!duration}
          onChange={(e) => {
            const value = e.target.valueAsNumber;
            media.current!.currentTime = value;
            setTime(value);
          }}
        />
        <time className="total">{clock(duration)}</time>
        <button
          aria-label={t('mediaSpeed') + ' ' + speed + '×'}
          title={t('mediaSpeed')}
          onClick={() => {
            const rate = nextSpeed(speed);
            media.current!.playbackRate = rate;
            setSpeed(rate);
          }}
        >
          {speed}×
        </button>
        <button
          aria-label={muteLabel}
          title={muteLabel}
          onClick={() => {
            media.current!.muted = !muted;
            setMuted(!muted);
          }}
        >
          <Icon name={muted ? 'mute' : 'sound'} />
        </button>
        <button
          title={lastLabel}
          aria-label={lastLabel}
          aria-pressed={video ? full : loop}
          onClick={
            video
              ? fullscreen
              : () => {
                  media.current!.loop = !loop;
                  setLoop(!loop);
                }
          }
        >
          <Icon name={video ? (full ? 'exit' : 'full') : 'loop'} />
        </button>
      </div>
    </div>
  );
}
