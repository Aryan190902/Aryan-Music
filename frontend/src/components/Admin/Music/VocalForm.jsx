import { useState } from 'react';
import { Wand2 } from 'lucide-react';
import { toast } from 'sonner';

import Field from '@/components/common/Field';
import SelectField from '@/components/common/SelectField';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Toggle } from '@/components/ui/toggle';

import { GENRES, INSTRUMENTS, LINE_UPS } from './options';
import VocalInput from './VocalInput';

/** Start from your own singing and have instruments played around it. */
export default function VocalForm({ header }) {
  const [vocal, setVocal] = useState(null);
  const [genre, setGenre] = useState('pop');
  const [instruments, setInstruments] = useState(LINE_UPS.pop);
  const [picked, setPicked] = useState(false);
  const [description, setDescription] = useState('');
  const [title, setTitle] = useState('');

  const chooseGenre = (next) => {
    setGenre(next);
    if (!picked) setInstruments(LINE_UPS[next] ?? []);
  };
  const toggle = (name) => {
    setPicked(true);
    setInstruments((old) => (old.includes(name) ? old.filter((n) => n !== name) : [...old, name].slice(0, 6)));
  };
  const count = instruments.length;

  function submit(event) {
    event.preventDefault();
    toast.info("This part isn't connected to the model yet"); // design only, for now
  }

  return (
    <Card>
      <CardContent>
        <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">{header}</div>
          <div className="grid gap-2 sm:col-span-2">
            <span className="text-sm font-semibold">Your vocal</span>
            <VocalInput value={vocal} onChange={setVocal} />
          </div>
          <fieldset className="sm:col-span-2">
            <legend className="mb-1 text-sm font-semibold">Instruments to add</legend>
            <p className="mb-2 text-xs text-muted-foreground">Each one comes back as its own track, played to fit your voice.</p>
            <div className="flex flex-wrap gap-2">
              {INSTRUMENTS.map((name) => (
                <Toggle key={name} className="capitalize" pressed={instruments.includes(name)} onPressedChange={() => toggle(name)}>
                  {name}
                </Toggle>
              ))}
            </div>
          </fieldset>
          <SelectField label="Genre" value={genre} onChange={chooseGenre} options={GENRES} />
          <Field label="Title (optional)" className="content-start">
            {(id) => <Input id={id} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />}
          </Field>
          <Field label="Anything else" hint="Mood, tempo, how it should build." className="content-start sm:col-span-2">
            {(id) => <Input id={id} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} />}
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
            <p className="text-xs text-muted-foreground">More instruments take longer and cost more.</p>
            <Button type="submit" disabled={!vocal || !count}>
              <Wand2 /> {count ? `Add ${count} instrument${count > 1 ? 's' : ''}` : 'Choose instruments'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
