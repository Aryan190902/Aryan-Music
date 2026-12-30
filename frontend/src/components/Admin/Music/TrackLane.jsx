import { useEffect, useRef } from 'react';

import Chip from './Chip';
import { trackLabel } from './options';

function Fader({ label, value, min, max, step, onChange, format }) {
  return (
    <label className="grid grid-cols-[3.5rem_1fr_3rem] items-center gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} className="w-full accent-primary"
        onChange={(e) => onChange(Number(e.target.value))} />
      <span className="text-right tabular-nums">{format(value)}</span>
    </label>
  );
}

const percent = (value) => `${Math.round(value * 100)}%`;
const decibels = (value) => `${value > 0 ? '+' : ''}${value} dB`;

function Waveform({ peaks }) {
  const canvas = useRef(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element || !peaks) return;
    const context = element.getContext('2d');
    context.clearRect(0, 0, element.width, element.height);
    context.fillStyle = getComputedStyle(element).color;
    peaks.forEach((peak, i) => {
      const height = Math.max(1, peak * element.height);
      context.fillRect((i * element.width) / peaks.length, (element.height - height) / 2, 1, height);
    });
  }, [peaks]);
  return <canvas ref={canvas} width={1200} height={120} className="h-full w-full text-primary" />;
}

export default function TrackLane({ name, settings, solo, peaks, failed, progress, onChange, onSolo, onSeek }) {
  const set = (key) => (value) => onChange({ ...settings, [key]: value });
  return (
    <li className="grid gap-3 rounded-2xl border bg-card p-4 md:grid-cols-[17rem_1fr]">
      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-semibold">{trackLabel(name)}</h4>
          <div className="flex gap-1">
            <Chip pressed={settings.mute} aria-label={`Mute ${trackLabel(name)}`} onClick={() => set('mute')(!settings.mute)}>Mute</Chip>
            <Chip pressed={solo} aria-label={`Solo ${trackLabel(name)}`} onClick={onSolo}>Solo</Chip>
          </div>
        </div>
        <Fader label="Volume" value={settings.volume} min={0} max={1.5} step={0.01} onChange={set('volume')} format={percent} />
        <Fader label="Bass" value={settings.bass} min={-12} max={12} step={1} onChange={set('bass')} format={decibels} />
        <Fader label="Treble" value={settings.treble} min={-12} max={12} step={1} onChange={set('treble')} format={decibels} />
      </div>
      <div
        className="relative h-24 cursor-pointer overflow-hidden rounded-xl bg-muted md:h-full"
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          onSeek((e.clientX - box.left) / box.width);
        }}
      >
        {peaks ? <Waveform peaks={peaks} /> : <p className="grid h-full place-items-center text-sm text-muted-foreground">{failed ? 'Could not load' : 'Loading…'}</p>}
        <span aria-hidden className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `${progress * 100}%` }} />
      </div>
    </li>
  );
}
