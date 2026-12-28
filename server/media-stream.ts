import { randomUUID } from 'node:crypto';
import { open, realpath, stat } from 'node:fs/promises';
import { relative, isAbsolute, resolve, sep } from 'node:path';
import {
  ADTS,
  MP3,
  MP4,
  QTFF,
  WEBM,
  FLAC,
  OGG,
  CustomSource,
  Input,
  Output,
  Mp4OutputFormat,
  EncodedPacketSink,
  EncodedVideoPacketSource,
  EncodedAudioPacketSource,
  NullTarget,
} from 'mediabunny';

export async function resolveMedia(directory: string, path: string) {
  const root = await realpath(directory);
  const target = await realpath(resolve(directory, path));
  const rel = relative(root, target);
  if (
    !rel ||
    rel === '..' ||
    rel.startsWith('..' + sep) ||
    isAbsolute(rel) ||
    !/\.(mp4|m4v|mov|webm|mp3|m4a|aac|ogg|opus|flac)$/i.test(target) ||
    !(await stat(target)).isFile()
  )
    throw Error('Invalid workspace media');
  return target;
}

export function* splitChunk(bytes: Uint8Array) {
  const limit = 512 * 1024;
  for (let pos = 0; pos < bytes.length; pos += limit) yield bytes.subarray(pos, pos + limit);
}

// Keep one open descriptor for the whole session, including files with a trailing moov box.
export async function openStream(directory: string, path: string, start: number) {
  const target = await resolveMedia(directory, path);
  const fd = await open(target, 'r');
  let input: Input | undefined;
  let closed = false;
  async function close() {
    if (closed) return;
    closed = true;
    input?.dispose();
    await fd.close();
  }
  try {
    const { size } = await fd.stat();
    const source = new CustomSource({
      getSize: () => size,
      prefetchProfile: 'fileSystem',
      maxCacheSize: 4 * 1024 ** 2,
      async read(from, to) {
        const bytes = new Uint8Array(to - from);
        for (let i = 0; i < bytes.length;) {
          const { bytesRead } = await fd.read(bytes, i, bytes.length - i, from + i);
          if (!bytesRead) throw Error('Media changed during playback');
          i += bytesRead;
        }
        return bytes;
      },
    });
    input = new Input({ source, formats: [MP4, QTFF, MP3, WEBM, ADTS, FLAC, OGG] });
    const video = await input.getPrimaryVideoTrack();
    const audio = await input.getPrimaryAudioTrack();
    const duration = await input.getDurationFromMetadata();
    if (!duration || !Number.isFinite(duration) || (!video && !audio))
      throw Error('No indexed media timeline');
    const at = Math.min(start, Math.max(0, duration - 0.001));
    const vs = video && new EncodedPacketSink(video);
    const as = audio && new EncodedPacketSink(audio);
    let v = vs && ((await vs.getKeyPacket(at)) ?? (await vs.getFirstKeyPacket()));
    if (video && !v) throw Error('No seekable video');
    let a = as && ((await as.getPacket(v?.timestamp ?? at)) ?? (await as.getFirstPacket()));
    const raw = !video && (await audio?.getCodec()) === 'mp3';
    const offset = raw ? Math.max(0, a?.timestamp ?? 0) : 0;
    const codecs = await Promise.all([video?.getCodecParameterString(), audio?.getCodecParameterString()]);
    const mime = raw
      ? 'audio/mpeg'
      : (video ? 'video' : 'audio') + '/mp4; codecs="' + codecs.filter(Boolean).join(', ') + '"';

    async function* frames() {
      if (raw) {
        // MSE audio/mpeg uses generated timestamps. Send whole frames, without ID3 artwork.
        while (a && as && !closed) {
          const packets: Uint8Array[] = [];
          let length = 0;
          while (a && length < 64 * 1024 && !closed) {
            packets.push(a.data);
            length += a.data.byteLength;
            a = await as.getNextPacket(a);
          }
          yield Buffer.concat(packets);
        }
        return;
      }
      // Repackage the original compressed packets, including B-frame timestamps. No transcoding.
      const boxes: Uint8Array[] = [];
      const collect = (data: Uint8Array) => {
        boxes.push(data);
      };
      const output = new Output({
        target: new NullTarget(),
        format: new Mp4OutputFormat({
          fastStart: 'fragmented',
          minimumFragmentDuration: 1,
          onFtyp: collect,
          onMoov: collect,
          onMoof: collect,
          onMdat: collect,
        }),
      });
      const vout = video && new EncodedVideoPacketSource((await video.getCodec())!);
      const aout = audio && new EncodedAudioPacketSource((await audio.getCodec())!);
      if (vout && video) output.addVideoTrack(vout, { rotation: await video.getRotation() });
      if (aout) output.addAudioTrack(aout);
      const vc = await video?.getDecoderConfig(),
        ac = await audio?.getDecoderConfig();
      let firstV = true,
        firstA = true;
      await output.start();
      while ((v || a) && !closed) {
        if (v && vs && vout && (!a || v.timestamp <= a.timestamp)) {
          await vout.add(v, firstV && vc ? { decoderConfig: vc } : undefined);
          firstV = false;
          v = await vs.getNextPacket(v);
        } else if (a && as && aout) {
          await aout.add(a, firstA && ac ? { decoderConfig: ac } : undefined);
          firstA = false;
          a = await as.getNextPacket(a);
        }
        // Hold ftyp until the initialization and first media segment can be sent together.
        if (boxes.length > 1) yield* splitChunk(Buffer.concat(boxes.splice(0)));
      }
      if (!closed) {
        await output.finalize();
        if (boxes.length) yield* splitChunk(Buffer.concat(boxes));
      }
    }
    return { info: { id: randomUUID(), duration, mime, offset }, chunks: frames(), close };
  } catch (error) {
    await close();
    throw error;
  }
}

// A pull protocol gives the player backpressure, even across a remote Paseo relay.
export function createMediaSessions() {
  type Session = Awaited<ReturnType<typeof openStream>>;
  const sessions = new Map<string, { stream: Session; timer: NodeJS.Timeout; busy: boolean }>();
  let pending = 0,
    disposed = false;
  async function close(id: string) {
    const entry = sessions.get(id);
    if (!entry) return false;
    sessions.delete(id);
    clearTimeout(entry.timer);
    await entry.stream.close();
    return true;
  }
  return {
    async open(root: string, path: string, start: number) {
      if (disposed || sessions.size + pending >= 16) throw Error('Media session limit');
      pending++;
      try {
        const stream = await openStream(root, path, start);
        if (disposed) {
          await stream.close();
          throw Error('Plugin stopped');
        }
        const { id } = stream.info;
        const timer = setTimeout(() => {
          void close(id);
        }, 120000);
        timer.unref();
        sessions.set(id, { stream, timer, busy: false });
        return stream.info;
      } finally {
        pending--;
      }
    },
    async read(id: string) {
      const entry = sessions.get(id);
      if (!entry || entry.busy) throw Error('Media session unavailable');
      entry.busy = true;
      entry.timer.refresh();
      try {
        const next = await entry.stream.chunks.next();
        if (!next.done) return new Uint8Array(next.value);
        await close(id);
        return new Uint8Array(0);
      } catch (e) {
        await close(id);
        throw e;
      } finally {
        entry.busy = false;
      }
    },
    async dispose() {
      disposed = true;
      await Promise.all([...sessions.keys()].map(close));
    },
    close,
  };
}
