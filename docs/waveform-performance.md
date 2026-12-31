# Waveform performance

Run the optional benchmark from the repository root with Node 24 or later.

```sh
npm ci
node scripts/bench-wave-peaks.ts
```

The script generates deterministic mono samples at 44.1 kHz for 1, 4 and
10 minutes. It reads no songs and makes no network requests.

## Reading the results

- **Build time** is the median of five fresh summaries of the same buffer.
  The first draw pays this cost plus the cost of computing the columns.
- **Redraw time** is the median of 25 calculations after five warm-ups at
  each width in physical pixels. The original loop takes strides through
  wide columns, so it can miss an isolated transient. The cached calculation
  includes every peak. Neither measurement includes painting the canvas.
- **Memory** counts the typed array payloads for the input, retained summary
  and output of one draw. The original loop retains no summary. Both methods
  produce one float per column. Object overhead and browser memory are excluded.

## What gets reused

Each mounted waveform keeps its own summary while its audio array stays the
same. Each level holds the largest absolute value in groups of 16 from the
level below. The extra floats take about 1/15 of the original buffer size.

A column uses whole blocks where they fit and checks partial blocks at the
edges, down to individual samples when needed. This preserves the original
floor and ceiling boundaries without scanning a long recording on each resize.
The audio buffer is treated as immutable. Replacing it builds a new summary,
and unmounting the waveform drops the component's reference to the old one.

Use `npx vitest run test/wave-peaks.test.ts` for correctness checks.
Timing varies by machine and is separate from the tests.
