export const audioTypes = ['mp3', 'm4a', 'wav', 'aac', 'ogg', 'opus', 'flac'];
export const videoTypes = ['mp4', 'm4v', 'webm', 'mov'];
const speeds = [0.75, 1, 1.25, 1.5, 2];
export const nextSpeed = (speed: number) => speeds[(speeds.indexOf(speed) + 1) % speeds.length];

export function clock(seconds: number) {
  const n = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const two = (x: number) => String(x).padStart(2, '0');
  const m = Math.floor(n / 60);
  return (m >= 60 ? Math.floor(m / 60) + ':' + two(m % 60) : m) + ':' + two(n % 60);
}

// Playback is independent of the optional, downsampled waveform.
export function canAnalyse(seconds: number, bytes: number) {
  return seconds > 0 && seconds <= 600 && bytes > 0 && bytes <= 24 * 1024 ** 2;
}

export function peaks(channels: Float32Array[], count = 180) {
  const length = channels[0].length;
  return Array.from({ length: count }, (_, i) => {
    const start = Math.floor((length * i) / count);
    const end = Math.floor((length * (i + 1)) / count);
    let peak = 0;
    for (const data of channels) for (let j = start; j < end; j++) peak = Math.max(peak, Math.abs(data[j]));
    return Math.min(1, peak);
  });
}

export function tide(samples: number[]) {
  const curves = [];
  for (let line = -12; line <= 12; line++) {
    let path = '';
    samples.forEach((value, i) => {
      const x = (500 * i) / (samples.length - 1);
      const level = (value * 2 + (samples[i - 1] ?? value) + (samples[i + 1] ?? value)) / 4;
      const ripple =
        0.52 * Math.sin(x / 29 + line * 0.21) + (0.42 * line) / 12 + 0.11 * Math.cos(x / 11 + line * 0.19);
      path += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + (65 + 56 * level * ripple).toFixed(1);
    });
    curves.push(path);
  }
  return curves.join('');
}
