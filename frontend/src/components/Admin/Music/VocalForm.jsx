import { useState } from 'react';
import { Wand2 } from 'lucide-react';
import { toast } from 'sonner';

import Field from '@/components/common/Field';
import SelectField from '@/components/common/SelectField';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Toggle } from '@/components/ui/toggle';
import api from '@/lib/api';

import { GENRES, INSTRUMENTS, KEYS, LINE_UPS } from './options';
import VocalInput from './VocalInput';

const EXTENSION = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg' };

/** Start from your own singing and have a backing track made for it. */
export default function VocalForm({ header, onCreated }) {
  const [vocal, setVocal] = useState(null);
  const [genre, setGenre] = useState('pop');
  const [instruments, setInstruments] = useState(LINE_UPS.pop);
  const [picked, setPicked] = useState(false);
  const [description, setDescription] = useState('');
  const [title, setTitle] = useState('');
  const [bpm, setBpm] = useState('');
  const [key, setKey] = useState('none');
  const [busy, setBusy] = useState(false);

  const chooseGenre = (next) => {
    setGenre(next);
    if (!picked) setInstruments(LINE_UPS[next] ?? []);
  };
  const toggle = (name) => {
    setPicked(true);
    setInstruments((old) => (old.includes(name) ? old.filter((n) => n !== name) : [...old, name].slice(0, 8)));
  };
  const count = instruments.length;

  async function submit(event) {
    event.preventDefault();
    const { blob, name } = vocal;
    const fileName = name.includes('.') ? name : `recording.${EXTENSION[blob.type] ?? 'webm'}`;
    const data = new FormData();
    // The fields go first, so the server has them however it reads the upload.
    data.append('title', title || (name === 'My recording' ? '' : name.replace(/\.[^.]+$/, '')));
    data.append('genre', genre === 'none' ? '' : genre);
    data.append('description', description);
    data.append('bpm', bpm);
    data.append('key', key);
    data.append('instruments', JSON.stringify(instruments));
    data.append('vocal', blob, fileName);
    setBusy(true);
    try {
      const reply = await api.post('/api/music/vocals', data);
      toast.success('Making your backing track. The first one after a break takes longer.');
      setVocal(null);
      setTitle('');
      onCreated(reply.data.song);
    } catch (error) {
      toast.error(error.response?.data?.msg ?? "Couldn't send your vocal");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardContent>
        <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">{header}</div>
          <Field label="Tempo (BPM)" hint="Gives you a click to record to. Wear headphones. Steady singing keeps parts in time." className="content-start">
            {(id) => (
              <Input id={id} type="number" inputMode="numeric" min={40} max={240} placeholder="e.g. 90" value={bpm}
                onChange={(e) => setBpm(e.target.value)} />
            )}
          </Field>
          <SelectField label="Key" value={key} onChange={setKey} options={KEYS} className="content-start" />
          <div className="grid gap-2 sm:col-span-2">
            <span className="text-sm font-semibold">Your vocal</span>
            <VocalInput value={vocal} onChange={setVocal} bpm={Number(bpm)} />
          </div>
          <fieldset className="sm:col-span-2">
            <legend className="mb-1 text-sm font-semibold">Instruments in the backing</legend>
            <p className="mb-2 text-xs text-muted-foreground">They're played together as one backing track, which you can split into separate tracks afterwards.</p>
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
          <Field label="Anything else" hint="Mood, style, how it should build." className="content-start sm:col-span-2">
            {(id) => <Input id={id} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} />}
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
            <p className="text-xs text-muted-foreground">Splitting it later costs one more run for each track.</p>
            <Button type="submit" disabled={!vocal || !count || busy}>
              <Wand2 /> {busy ? 'Sending…' : count ? 'Make the backing' : 'Choose instruments'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
