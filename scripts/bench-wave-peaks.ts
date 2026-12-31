import { summarizePeaks } from '../src/dsp/wave-peaks.ts';

const SAMPLE_RATE = 44_100;
const WIDTHS = [320, 800, 1600, 3200];
const WARMUPS = 5;
const RUNS = 25;
const BUILDS = 5;

type Peaks = { peaks: Float32Array; max: number };

function makeAudio(minutes: number): Float32Array {
  const audio = new Float32Array(minutes * 60 * SAMPLE_RATE);
  let seed = 1;
  for (let i = 0; i < audio.length; i++) {
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
    audio[i] = seed / 0x8000_0000 - 1;
  }
  return audio;
}

// The original Wave.tsx peak and normalization calculation.
function originalPeaks(audio: Float32Array, w: number): Peaks {
  const step = audio.length / w;
  const peaks = new Float32Array(w);
  let max = 1e-6;
  for (let x = 0; x < w; x++) {
    const end = Math.min(audio.length, Math.ceil((x + 1) * step));
    const jump = Math.max(1, Math.floor(step / 200));
    for (let i = Math.floor(x * step); i < end; i += jump) peaks[x] = Math.max(peaks[x], Math.abs(audio[i]));
    max = Math.max(max, peaks[x]);
  }
  return { peaks, max };
}

function median(times: number[]) {
  times.sort((a, b) => a - b);
  return times[Math.floor(times.length / 2)];
}

function measureRedraw(build: () => Peaks) {
  for (let i = 0; i < WARMUPS; i++) build();

  const times: number[] = [];
  let outputBytes = 0;
  let checksum = 0;
  for (let i = 0; i < RUNS; i++) {
    const start = performance.now();
    const { peaks, max } = build();
    times.push(performance.now() - start);
    outputBytes = peaks.byteLength;
    checksum += max + peaks[i % peaks.length];
  }
  if (!Number.isFinite(checksum)) throw new Error('Non-finite peak data');

  return { medianMs: median(times), outputBytes };
}

console.log(`Node ${process.version}, 44.1 kHz, ${BUILDS} builds, ${WARMUPS} warm-ups and ${RUNS} timed redraws per width`);

for (const minutes of [1, 4, 10]) {
  const audio = makeAudio(minutes);
  const builds: number[] = [];
  function prepare() {
    const start = performance.now();
    const result = summarizePeaks(audio);
    builds.push(performance.now() - start);
    return result;
  }
  for (let i = 1; i < BUILDS; i++) prepare();
  const summary = prepare();

  console.log(`\n${minutes} min: ${audio.byteLength} input bytes, ${summary.bytes} summary bytes, ${median(builds).toFixed(3)} ms median summary build`);
  console.table(WIDTHS.map(width => {
    const original = measureRedraw(() => originalPeaks(audio, width));
    const cached = measureRedraw(() => ({ peaks: summary.columns(width), max: summary.max }));
    return {
      width,
      originalMedianMs: original.medianMs.toFixed(3),
      cachedMedianMs: cached.medianMs.toFixed(3),
      originalOutputBytes: original.outputBytes,
      cachedOutputBytes: cached.outputBytes,
    };
  }));
}
