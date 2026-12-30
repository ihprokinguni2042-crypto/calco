import { useLayoutEffect, useRef, useState } from 'preact/hooks';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** Where the pen mark goes; null when nothing was traced for this knob. */
  mark: number | null;
  format: (v: number) => string;
  onChange: (v: number) => void;
}
const SWEEP = 270;
const RESET_KEY = 'Delete';
const at = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
};

/** A knob from a recall sheet: printed in ink, with the traced position marked in pen. */
export function Knob({ label, value, min, max, step, mark, format, onChange }: Props) {
  const [editing, setEditing] = useState(false);
  const slider = useRef<SVGSVGElement>(null);
  const editor = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (editing) {
      editor.current?.focus();
      editor.current?.select();
    }
  }, [editing]);
  const drag = useRef<{ y: number; x: number; v: number } | null>(null);
  const angle = (v: number) => ((v - min) / (max - min) - 0.5) * SWEEP;
  const set = (v: number) => onChange(Math.round(Math.min(max, Math.max(min, v)) / step) * step);
  const big = (max - min) / 10;
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      setEditing(true);
      return;
    }
    const to: Record<string, number> = { ArrowUp: value + step, ArrowRight: value + step, ArrowDown: value - step, ArrowLeft: value - step, PageUp: value + big, PageDown: value - big, Home: min, End: max };
    if (mark !== null && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) to[RESET_KEY] = mark;
    if (!(e.key in to)) return;
    e.preventDefault();
    set(to[e.key]);
  };
  const [px, py] = at(angle(value), 31);
  const [ix, iy] = at(angle(value), 12);
  const m = mark === null ? null : angle(mark);
  const [mx1, my1] = at(m ?? 0, 35);
  const [mx2, my2] = at((m ?? 0) + 2.5, 50);
  return (
    <div class="knob">
      <svg
        viewBox="-4 -4 108 104"
        ref={slider}
        role="slider"
        tabindex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={format(value)}
        aria-keyshortcuts={mark === null ? undefined : RESET_KEY}
        onKeyDown={key}
        onDblClick={() => mark !== null && set(mark)}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, v: value };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d) set(d.v + ((d.y - e.clientY + (e.clientX - d.x)) / 180) * (max - min));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {Array.from({ length: 11 }, (_, i) => {
          const d = (i / 10 - 0.5) * SWEEP;
          const [x1, y1] = at(d, 41);
          const [x2, y2] = at(d, i % 5 === 0 ? 48 : 45);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} class="ink" stroke-width={i % 5 === 0 ? 2 : 1.2} />;
        })}
        <circle cx="50" cy="50" r="35" class="ink hollow" stroke-width="2" />
        <circle cx="50" cy="50" r="24" class="ink none" stroke-width="1" />
        <line x1={ix} y1={iy} x2={px} y2={py} class="ink" stroke-width="5" stroke-linecap="round" />
        {m !== null && <line x1={mx1} y1={my1} x2={mx2} y2={my2} class="pen" stroke-width="5.5" stroke-linecap="round" />}
      </svg>
      <span class="knob-label">{label}</span>
      {editing ? (
        <input
          class="knob-value"
          aria-label={label}
          inputMode={min < 0 ? 'text' : 'decimal'}
          style={{ width: '5em', font: 'inherit', textAlign: 'center' }}
          defaultValue={String(Math.round(value / step) * step)}
          ref={editor}
          onKeyDown={(e) => {
            if (e.isComposing || (e.key !== 'Enter' && e.key !== 'Escape')) return;
            e.preventDefault();
            if (e.key === 'Escape') e.currentTarget.value = '';
            slider.current?.focus();
          }}
          onBlur={(e) => {
            const text = e.currentTarget.value.trim().replace(',', '.');
            const v = Number(text);
            if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(text) && Number.isFinite(v)) set(v);
            setEditing(false);
          }}
        />
      ) : (
        <button type="button" class="knob-value" style={{ border: 0, padding: 0, font: 'inherit' }} onClick={() => setEditing(true)}>
          {format(value)}
        </button>
      )}
      <span class="knob-pen" aria-hidden="true">{mark === null ? '' : format(mark).replace(/ ?(%|ms)$/, '')}</span>
    </div>
  );
}
