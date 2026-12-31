import { useEffect, useMemo, useRef } from 'preact/hooks';
import { summarizePeaks } from '../dsp/wave-peaks';

interface Props {
  audio: Float32Array;
  color: string;
  /** 0 to 1, polled while playing. */
  position?: () => number | null;
  label: string;
}

/** A waveform in ink. */
export function Wave({ audio, color, position, label }: Props) {
  const summary = useMemo(() => summarizePeaks(audio), [audio]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const head = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = canvas.current!;
    const draw = () => {
      const dpr = devicePixelRatio;
      const w = (el.width = Math.round(el.clientWidth * dpr));
      const h = (el.height = Math.round(el.clientHeight * dpr));
      const g = el.getContext('2d')!;
      const peaks = summary.columns(w);
      g.fillStyle = color;
      for (let x = 0; x < w; x++) {
        const y = Math.max(dpr, (peaks[x] / summary.max) * h);
        g.fillRect(x, (h - y) / 2, 1, y);
      }
    };
    draw();
    const o = new ResizeObserver(draw);
    o.observe(el);

    // Zoom or a screen change can leave the canvas's CSS size unchanged.
    let resolution: MediaQueryList;
    const watchResolution = () => {
      resolution = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
      resolution.addEventListener('change', onChange, { once: true });
    };
    const onChange = () => {
      watchResolution();
      draw();
    };
    watchResolution();

    return () => {
      o.disconnect();
      resolution.removeEventListener('change', onChange);
    };
  }, [summary, color]);

  useEffect(() => {
    if (!position) return;
    let raf = 0;
    const tick = () => {
      const p = position();
      if (head.current) {
        head.current.hidden = p === null;
        if (p !== null) head.current.style.left = `${p * 100}%`;
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [position]);

  return (
    <div class="wave">
      <canvas ref={canvas} role="img" aria-label={label} />
      {position && <div class="playhead" ref={head} hidden />}
    </div>
  );
}
