import { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';

import { Card } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Toggle } from '@/components/ui/toggle';
import { cn } from '@/lib/utils';

import { trackLabel } from './options';

function Fader({ label, track, value, min, max, step, onChange, format }) {
  return (
    <div className="grid grid-cols-[3.5rem_1fr_3.25rem] items-center gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <Slider thumbLabel={`${track} ${label.toLowerCase()}`} min={min} max={max} step={step} value={[value]}
        onValueChange={([next]) => onChange(next)} />
      <span className="text-right tabular-nums">{format(value)}</span>
    </div>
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
      const height = Math.max(2, peak * element.height);
      context.fillRect((i * element.width) / peaks.length, (element.height - height) / 2, 1.5, height);
    });
  }, [peaks]);
  return <canvas ref={canvas} width={1200} height={120} className="h-full w-full text-primary" />;
}

/** A track that has been asked for and isn't back yet. */
export function PendingLane({ name }) {
  return (
    <Card className="flex items-center gap-3 p-4 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" />
      <span><span className="font-semibold text-foreground">{trackLabel(name)}</span> is being split from the song…</span>
    </Card>
  );
}

export default function TrackLane({ name, settings, solo, silenced, note, peaks, failed, progress, onChange, onSolo, onSeek }) {
  const set = (key) => (value) => onChange({ ...settings, [key]: value });
  const label = trackLabel(name);
  return (
    <Card>
      <section aria-label={`${label} track`} className="grid gap-4 p-4 md:grid-cols-[17rem_1fr]">
        <div className="grid content-start gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold">{label}</h3>
            <div className="flex gap-1.5">
              <Toggle className="h-8 px-3 text-xs" pressed={settings.mute} aria-label={`Mute ${label}`} onPressedChange={set('mute')}>Mute</Toggle>
              <Toggle className="h-8 px-3 text-xs" pressed={solo} aria-label={`Solo ${label}`} onPressedChange={onSolo}>Solo</Toggle>
            </div>
          </div>
          <Fader label="Volume" track={label} value={settings.volume} min={0} max={1.5} step={0.01} onChange={set('volume')} format={percent} />
          <Fader label="Bass" track={label} value={settings.bass} min={-12} max={12} step={1} onChange={set('bass')} format={decibels} />
          <Fader label="Treble" track={label} value={settings.treble} min={-12} max={12} step={1} onChange={set('treble')} format={decibels} />
          {note && <p className="text-xs text-muted-foreground">{note}</p>}
        </div>
        <div
          className="relative h-24 cursor-pointer overflow-hidden rounded-xl bg-muted md:h-full md:min-h-28"
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            onSeek((e.clientX - box.left) / box.width);
          }}
        >
          <div className={cn('h-full transition-opacity', silenced && 'opacity-30')}>
            {peaks ? <Waveform peaks={peaks} /> : (
              <p className="grid h-full place-items-center text-sm text-muted-foreground">{failed ? 'Could not load' : 'Loading…'}</p>
            )}
          </div>
          <span aria-hidden className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `${progress * 100}%` }} />
        </div>
      </section>
    </Card>
  );
}
