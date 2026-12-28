type Transport = {
  open: (start: number) => Promise<{ id: string; mime: string; duration: number; offset: number }>;
  read: (id: string) => Promise<Uint8Array>;
  close: (id: string) => Promise<boolean>;
};

export function bufferedAhead(ranges: TimeRanges, time: number) {
  for (let i = 0; i < ranges.length; i++) {
    if (ranges.start(i) <= time + 0.08 && time < ranges.end(i)) return ranges.end(i) - time;
  }
  return 0;
}

// One outstanding binary RPC per player. Seek invalidates pending reads before appending.
export function streamInto(el: HTMLMediaElement, rpc: Transport, fail: () => void) {
  const source = new MediaSource();
  const url = URL.createObjectURL(source);
  let buffer: SourceBuffer | undefined, session: string | undefined;
  let stopped = false,
    busy = false,
    ended = false;
  let version = 0,
    target: number | null = 0;
  let retry = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function release() {
    if (session) void rpc.close(session).catch(() => {});
    session = undefined;
  }
  function error() {
    if (stopped) return;
    stop();
    fail();
  }
  function seek() {
    if (stopped || (target === null && bufferedAhead(el.buffered, el.currentTime) > 0)) return;
    version++;
    target = el.currentTime;
    retry = false;
    ended = false;
    release();
    // A SourceBuffer range removal cannot be aborted. Its updateend resumes the pump.

    void pump();
  }
  function wake() {
    void pump();
  }
  async function pump() {
    if (stopped || busy || ended || buffer?.updating || source.readyState === 'closed') return;
    clearTimeout(timer);
    const current = version;
    busy = true;
    try {
      if (target !== null) {
        if (buffer && source.readyState === 'open') buffer.abort();
        if (buffer && buffer.buffered.length) {
          buffer.remove(0, Infinity);
          return;
        }
        const info = await rpc.open(target);
        if (stopped || version !== current) {
          void rpc.close(info.id).catch(() => {});
          return;
        }
        session = info.id;
        if (!MediaSource.isTypeSupported(info.mime)) throw Error('Unsupported stream');
        if (!buffer) {
          buffer = source.addSourceBuffer(info.mime);
          buffer.addEventListener('updateend', wake);
          buffer.addEventListener('error', error);
        }
        if (source.readyState === 'open') source.duration = info.duration;
        buffer.timestampOffset = info.offset;
        target = null;
      }
      if (!session || !buffer) return;
      const now = el.currentTime;
      if (buffer.buffered.length && buffer.buffered.start(0) < now - 30) {
        buffer.remove(0, now - 15);
        return;
      }
      if (bufferedAhead(el.buffered, now) >= (el.paused ? 4 : 15)) {
        timer = setTimeout(wake, 500);
        return;
      }
      let bytes: Uint8Array;
      try {
        bytes = await rpc.read(session);
      } catch (e) {
        // A paused tab may have outlived its server lease.
        if (retry || version !== current || stopped) throw e;
        retry = true;
        release();
        target = el.currentTime;
        version++;
        return;
      }
      if (stopped || version !== current) return;
      if (!bytes.length) {
        ended = true;
        session = undefined;
        source.endOfStream();
        return;
      }
      retry = false;
      buffer.appendBuffer(new Uint8Array(bytes));
    } catch {
      if (!stopped && version === current) error();
    } finally {
      busy = false;
      if (!stopped && current !== version) void pump();
    }
  }
  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    release();
    source.removeEventListener('sourceopen', wake);
    el.removeEventListener('seeking', seek);
    el.removeEventListener('play', wake);
    el.removeEventListener('error', error);
    buffer?.removeEventListener('updateend', wake);
    buffer?.removeEventListener('error', error);
    el.removeAttribute('src');
    el.load();
    URL.revokeObjectURL(url);
  }
  source.addEventListener('sourceopen', wake);
  el.addEventListener('seeking', seek);
  el.addEventListener('play', wake);
  el.addEventListener('error', error);
  el.src = url;
  return stop;
}
