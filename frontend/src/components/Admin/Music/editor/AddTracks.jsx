import { useState } from 'react';
import { Check, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Toggle } from '@/components/ui/toggle';

import { TRACKS } from '../options';

/** Pick more parts to split out of the song, or out of a vocal's backing. */
export default function AddTracks({ taken, busy, onSplit, fromVocal }) {
  const [open, setOpen] = useState(false);
  const [wanted, setWanted] = useState([]);
  // A backing has no voice in it to pull out.
  const choices = fromVocal ? TRACKS.filter(([name]) => !name.endsWith('vocals')) : TRACKS;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="sm" className="h-9 rounded-lg"><Plus /> Add track</Button>
      </PopoverTrigger>
      <PopoverContent>
        <p className="font-semibold">{fromVocal ? 'Split a part out of the backing' : 'Split a part out of the song'}</p>
        <p className="mt-1 mb-3 text-xs text-muted-foreground">
          The model rebuilds each part, so it is a close match, not an exact split.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {choices.map(([name, label]) => {
            const status = taken.get(name);
            return (
              <Toggle key={name} className="h-8 px-3 text-xs" pressed={wanted.includes(name)}
                disabled={status === 'working' || status === 'done'}
                onPressedChange={(on) => setWanted((old) => (on ? [...old, name] : old.filter((n) => n !== name)))}>
                {status === 'done' && <Check />}
                {label}
              </Toggle>
            );
          })}
        </div>
        <Button size="sm" className="mt-3 w-full" disabled={!wanted.length || busy}
          onClick={async () => {
            if (await onSplit(wanted)) {
              setWanted([]);
              setOpen(false);
            }
          }}>
          {busy ? 'Starting…' : wanted.length ? `Split ${wanted.length} part${wanted.length > 1 ? 's' : ''}` : 'Choose parts'}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
