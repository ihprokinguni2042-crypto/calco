import { describe, expect, it } from 'vitest';
import { summarizePeaks } from '../src/dsp/wave-peaks';

function scanColumns(audio: Float32Array, width: number): Float32Array {
  const result = new Float32Array(width);
  const step = audio.length / width;
  for (let x = 0; x < width; x++) {
    const start = Math.floor(x * step);
    const end = Math.min(audio.length, Math.ceil((x + 1) * step));
    for (let i = start; i < end; i++) {
      result[x] = Math.max(result[x], Math.abs(audio[i]));
    }
  }
  return result;
}

describe('waveform peaks', () => {
  it('keeps silent columns at zero', () => {
    const summary = summarizePeaks(new Float32Array(1024));
    expect(summary.columns(7)).toEqual(new Float32Array(7));
    expect(summary.max).toBe(1e-6);
  });

  it('covers a short signal when there are more columns than samples', () => {
    const summary = summarizePeaks(Float32Array.of(-0.25, 0.75));
    expect(summary.columns(5)).toEqual(Float32Array.of(0.25, 0.25, 0.75, 0.75, 0.75));
  });

  it('keeps single-sample peaks of either sign in wide columns', () => {
    const audio = new Float32Array(4097);
    audio[233] = -0.875;
    audio[3101] = 0.625;
    expect(summarizePeaks(audio).columns(2)).toEqual(Float32Array.of(0.875, 0.625));
  });

  it('shares the boundary sample only when a column boundary is fractional', () => {
    const summary = summarizePeaks(Float32Array.of(0, 0.25, -0.75, 0.5, 0));
    expect(summary.columns(2)).toEqual(Float32Array.of(0.75, 0.75));
    expect(summary.columns(5)).toEqual(Float32Array.of(0, 0.25, 0.75, 0.5, 0));
  });

  it('includes the final sample of a partial block', () => {
    const audio = new Float32Array(2049);
    audio[audio.length - 1] = -0.375;
    expect(summarizePeaks(audio).columns(4)).toEqual(Float32Array.of(0, 0, 0, 0.375));
  });

  it('matches a direct scan across resolutions', () => {
    const audio = Float32Array.from({ length: 1031 }, (_, i) => (((i * 43) % 97) - 48) / 64);
    const summary = summarizePeaks(audio);
    for (const width of [1, 2, 7, 31, 32, 33, 63, 64, 65, 1030, 1031, 1032]) {
      expect(summary.columns(width), `width ${width}`).toEqual(scanColumns(audio, width));
    }
  });

  it('returns raw peaks and a global maximum for normalization', () => {
    const summary = summarizePeaks(Float32Array.of(0, 0.25, 0.125, -0.5));
    const peaks = summary.columns(2);
    expect(peaks).toEqual(Float32Array.of(0.25, 0.5));
    expect(summary.max).toBe(0.5);
    expect(peaks.map((peak) => peak / summary.max)).toEqual(Float32Array.of(0.5, 1));
  });

  it('uses a positive normalization floor without clamping quiet peaks', () => {
    const summary = summarizePeaks(Float32Array.of(-1e-8, 2e-8));
    expect(summary.columns(2)).toEqual(Float32Array.of(1e-8, 2e-8));
    expect(summary.max).toBe(1e-6);
  });

  it('returns no columns at zero width', () => {
    const summary = summarizePeaks(Float32Array.of(0.5));
    expect(summary.columns(0)).toEqual(new Float32Array(0));
  });

  it('returns zero peaks for empty audio', () => {
    const summary = summarizePeaks(new Float32Array(0));
    expect(summary.columns(5)).toEqual(new Float32Array(5));
    expect(summary.max).toBe(1e-6);
  });
});
