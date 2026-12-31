import { AudioLines, Mic } from 'lucide-react';

import { cn } from '@/lib/utils';

const MODES = [['lyrics', 'From lyrics', AudioLines], ['vocal', 'From my vocal', Mic]];

/** The two ways to start a song, shown at the top of the form. */
export default function ModeSwitch({ mode, onMode }) {
  return (
    <div role="tablist" aria-label="How to start" className="grid grid-cols-2 gap-1 rounded-full border bg-muted p-1">
      {MODES.map(([value, label, Icon]) => (
        <button key={value} type="button" role="tab" aria-selected={mode === value} onClick={() => onMode(value)}
          className={cn(
            'flex cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
            mode === value ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'
          )}>
          <Icon className="size-4" /> {label}
        </button>
      ))}
    </div>
  );
}
