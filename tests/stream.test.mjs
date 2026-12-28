import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stat, mkdtemp, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveMedia, splitChunk } from '../server/media-stream.ts';
import { streamInto, bufferedAhead } from '../client/media-buffer.ts';
import { createMediaSessions } from '../server/media-stream.ts';
import { execFileSync } from 'node:child_process';

test('streaming is confined to regular media files within the workspace', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'myp-stream-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'demo.MP4');
  await writeFile(file, 'test');
  assert.equal((await resolveMedia(dir, file)).endsWith('demo.MP4'), true);
  await symlink(import.meta.filename, join(dir, 'outside.mp4'));
  for (const path of [join(dir, 'outside.mp4'), import.meta.filename, dir, join(dir, '../movie.mp4')])
    await assert.rejects(resolveMedia(dir, path));
});
test('binary chunks stay bounded and reconstruct without gaps', () => {
  const data = Uint8Array.from({ length: 1300001 }, (_, i) => i % 241);
  const slices = [...splitChunk(data)];
  assert.ok(slices.length >= 3 && slices.every((x) => x.length <= 512 * 1024));
  assert.deepEqual(Buffer.concat(slices), Buffer.from(data));
});

const ranges = (...pairs) => ({ length: pairs.length, start: (i) => pairs[i][0], end: (i) => pairs[i][1] });
const tick = () => new Promise((resolve) => setImmediate(resolve));
test('buffer estimates never count an unbuffered gap', () => {
  const r = ranges([0, 2], [18, 30]);
  assert.equal(bufferedAhead(r, 10), 0);
  assert.equal(bufferedAhead(r, 20), 10);
});
test('seek drops stale chunk, pause applies backpressure, close releases session', async (t) => {
  let ms;
  const sb = Object.assign(new EventTarget(), {
    buffered: ranges(),
    abort() {},
    appendBuffer(b) {
      received.push(b[0]);
    },
  });
  class MS extends EventTarget {
    static isTypeSupported() {
      return true;
    }
    readyState = 'open';
    constructor() {
      super();
      ms = this;
    }
    addSourceBuffer() {
      return sb;
    }
  }
  t.mock.method(URL, 'createObjectURL', () => 'blob:test');
  t.mock.method(URL, 'revokeObjectURL', () => {});
  globalThis.MediaSource = MS;
  t.after(() => {
    delete globalThis.MediaSource;
  });
  const el = Object.assign(new EventTarget(), {
    currentTime: 0,
    paused: true,
    buffered: ranges(),
    load() {},
    removeAttribute() {},
  });
  const opened = [],
    released = [],
    received = [];
  let resolveRead,
    reads = 0,
    failed = false;
  const stop = streamInto(
    el,
    {
      open: async (start) => {
        opened.push(start);
        return { id: String(start), mime: 'audio/mpeg', duration: 90, offset: start };
      },
      read: async (id) => {
        reads++;
        return id === '0' ? new Promise((r) => (resolveRead = r)) : Uint8Array.of(2);
      },
      close: async (id) => {
        released.push(id);
        return true;
      },
    },
    () => {
      failed = true;
    },
  );
  t.after(stop);
  ms.dispatchEvent(new Event('sourceopen'));
  await tick();
  el.currentTime = 35;
  el.dispatchEvent(new Event('seeking'));
  el.currentTime = 52;
  el.dispatchEvent(new Event('seeking'));
  resolveRead(Uint8Array.of(1));
  await tick();
  assert.deepEqual(opened, [0, 52]);
  assert.deepEqual(received, [2]);
  assert.equal(sb.timestampOffset, 52);
  el.buffered = sb.buffered = ranges([52, 60]);
  sb.dispatchEvent(new Event('updateend'));
  await tick();
  assert.equal(reads, 2);
  stop();
  assert.deepEqual(released, ['0', '52']);
  assert.equal(failed, false);
});
const available = (() => {
  try {
    execFileSync('ffprobe', ['-version']);
    if (!execFileSync('ffmpeg', ['-hide_banner', '-encoders']).toString().includes('libx264')) return false;
    return true;
  } catch {
    return false;
  }
})();
test(
  'decode first fragment and seek into a tail-indexed MP4 without transferring the entire file',
  { skip: !available },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'myp-indexed-'));
    const sessions = createMediaSessions();
    t.after(async () => {
      await sessions.dispose();
      await rm(dir, { recursive: true, force: true });
    });
    const path = join(dir, 'input.mp4');
    const ff = (...args) => execFileSync('ffmpeg', ['-loglevel', 'error', ...args]);
    ff(
      '-f',
      'lavfi',
      '-i',
      'testsrc2=size=320x180:rate=12',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=400',
      '-t',
      '12',
      '-c:v',
      'libx264',
      '-g',
      '24',
      '-bf',
      '2',
      '-c:a',
      'aac',
      path,
    );
    for (const at of [0, 9]) {
      const info = await sessions.open(dir, path, at);
      assert.match(info.mime, /avc1.*mp4a/);
      const parts = [];
      while (!parts.some((b) => Buffer.from(b).includes('mdat'))) {
        const b = await sessions.read(info.id);
        assert.ok(b.length);
        parts.push(b);
      }
      const preview = join(dir, 'preview.mp4');
      const bytes = Buffer.concat(parts);
      assert.ok(bytes.length < (await stat(path)).size / 2);
      await writeFile(preview, bytes);
      ff('-xerror', '-i', preview, '-f', 'null', '-');
      const first = Number(
        execFileSync('ffprobe', [
          '-v',
          'error',
          '-select_streams',
          'v:0',
          '-show_entries',
          'stream=start_time',
          '-of',
          'csv=p=0',
          preview,
        ]),
      );
      assert.ok(first >= at - 2.1 && first <= at + 0.1);
      await sessions.close(info.id);
      await assert.rejects(sessions.read(info.id));
    }
  },
);

test('MP3 uses timestamped restarts and complete frame batches', { skip: !available }, async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'myp-mpeg-'));
  const sessions = createMediaSessions();
  t.after(async () => {
    await sessions.dispose();
    await rm(dir, { recursive: true, force: true });
  });
  const path = join(dir, 'seek.mp3');
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=600',
    '-t',
    '32',
    '-b:a',
    '192k',
    path,
  ]);
  const info = await sessions.open(dir, path, 17);
  assert.equal(info.mime, 'audio/mpeg');
  assert.ok(Math.abs(info.offset - 17) < 0.05);
  const part = await sessions.read(info.id);
  assert.ok(part.length > 0 && part.length < (await stat(path)).size / 3);
  execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-f', 'mp3', '-i', 'pipe:0', '-f', 'null', '-'], {
    input: part,
  });
  while ((await sessions.read(info.id)).length) {}
  await assert.rejects(sessions.read(info.id));
});
