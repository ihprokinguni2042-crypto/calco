// Each level needs about 1/16 as many floats as the previous one.
const BLOCK = 16;

function peak(data: Float32Array, start: number, end: number) {
  let value = 0;
  for (let i = start; i < end; i++) value = Math.max(value, Math.abs(data[i]));
  return value;
}

/** Keep a pyramid of absolute peaks for one immutable buffer. */
export function summarizePeaks(audio: Float32Array) {
  const levels = [audio];
  let bytes = 0;
  let data = audio;
  while (data.length > 1) {
    const next = new Float32Array(Math.ceil(data.length / BLOCK));
    for (let i = 0; i < next.length; i++) {
      next[i] = peak(data, i * BLOCK, Math.min((i + 1) * BLOCK, data.length));
    }
    levels.push(next);
    bytes += next.byteLength;
    data = next;
  }

  function rangePeak(start: number, end: number) {
    let value = 0;
    for (const level of levels) {
      // Only whole blocks can move up a level. Read the two partial edges
      // here so a transient just outside this column doesn't bleed into it.
      const first = Math.ceil(start / BLOCK);
      const last = Math.floor(end / BLOCK);
      if (first >= last) return Math.max(value, peak(level, start, end));
      value = Math.max(value, peak(level, start, first * BLOCK), peak(level, last * BLOCK, end));
      start = first;
      end = last;
    }
    return value;
  }

  function columns(width: number) {
    const peaks = new Float32Array(width);
    const step = audio.length / width;
    for (let x = 0; x < width; x++) {
      peaks[x] = rangePeak(Math.floor(x * step), Math.min(audio.length, Math.ceil((x + 1) * step)));
    }
    return peaks;
  }

  return { columns, max: Math.max(1e-6, Math.abs(data[0] ?? 0)), bytes };
}
