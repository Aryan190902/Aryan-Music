import { Trash2 } from 'lucide-react';

import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { Slider } from '@/components/ui/slider';
import { Toggle } from '@/components/ui/toggle';

const percent = (value) => `${Math.round(value * 100)}%`;
const decibels = (value) => `${value > 0 ? '+' : ''}${value} dB`;

function Fader({ label, track, value, min, max, step, onChange, format }) {
  return (
    <div className="grid grid-cols-[2.25rem_1fr] items-center gap-1.5 md:grid-cols-[2.25rem_1fr_3rem]">
      <span className="text-white/55">{label}</span>
      <Slider thumbLabel={`${track} ${label.toLowerCase()}`} trackClassName="h-1 bg-white/15" className="h-4 [&_[role=slider]]:size-3"
        min={min} max={max} step={step} value={[value]} onValueChange={([next]) => onChange(next)} />
      <span className="hidden text-right text-white/70 tabular-nums md:block">{format(value)}</span>
    </div>
  );
}

const SWITCH = 'h-6 w-7 rounded-md border-white/20 bg-white/5 px-0 text-[11px] text-white hover:bg-white/15';

/** One row of the left-hand list: what the track is, and how loud and bright it is. */
export default function ChannelStrip({ label, detail, colour, settings, solo, onChange, onSolo, onDelete }) {
  const set = (key) => (value) => onChange({ ...settings, [key]: value });
  return (
    <div className="flex h-full flex-col justify-center gap-1 px-2.5 text-[11px]">
      <div className="mb-0.5 flex items-center gap-1.5">
        <span aria-hidden className="h-4 w-1 shrink-0 rounded-full" style={{ background: colour }} />
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold" title={detail ? `${label}: ${detail}` : label}>
          {label}
        </span>
        {onDelete && (
          <ConfirmDialog
            trigger={
              <button type="button" className="cursor-pointer text-white/50 hover:text-white" aria-label={`Delete ${label}`}>
                <Trash2 className="size-3.5" />
              </button>
            }
            title={`Delete ${label}?`}
            description="The recording will be removed. This can't be undone."
            confirmLabel="Delete"
            destructive
            onConfirm={onDelete}
          />
        )}
        <Toggle className={SWITCH} pressed={settings.mute} aria-label={`Mute ${label}`} onPressedChange={set('mute')}>M</Toggle>
        <Toggle className={SWITCH} pressed={solo} aria-label={`Solo ${label}`} onPressedChange={onSolo}>S</Toggle>
      </div>
      <Fader label="Vol" track={label} value={settings.volume} min={0} max={1.5} step={0.01} onChange={set('volume')} format={percent} />
      <Fader label="Bass" track={label} value={settings.bass} min={-12} max={12} step={1} onChange={set('bass')} format={decibels} />
      <Fader label="Treb" track={label} value={settings.treble} min={-12} max={12} step={1} onChange={set('treble')} format={decibels} />
    </div>
  );
}
