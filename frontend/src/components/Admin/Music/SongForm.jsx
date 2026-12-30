import { useState } from 'react';
import { toast } from 'sonner';

import Field from '@/components/common/Field';
import SelectField from '@/components/common/SelectField';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Toggle } from '@/components/ui/toggle';
import api from '@/lib/api';

import { GENRES, INSTRUMENTS, LANGUAGES, LENGTHS, LINE_UPS, VOICES } from './options';

const EMPTY = {
  title: '', genre: 'pop', instruments: LINE_UPS.pop, voice: 'female', language: 'unknown', seconds: '60',
  instrumental: false, lyrics: '', description: '',
};

export default function SongForm({ onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState(false); // the instruments were changed by hand
  const set = (name) => (value) => setForm((old) => ({ ...old, [name]: value }));
  const chooseGenre = (genre) =>
    setForm((old) => ({ ...old, genre, instruments: picked ? old.instruments : LINE_UPS[genre] ?? [] }));
  const toggle = (instrument) => {
    setPicked(true);
    set('instruments')(
      form.instruments.includes(instrument)
        ? form.instruments.filter((name) => name !== instrument)
        : [...form.instruments, instrument].slice(0, 8)
    );
  };

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post('/api/music/songs', {
        ...form,
        genre: form.genre === 'none' ? '' : form.genre,
        seconds: Number(form.seconds),
      });
      toast.success('Making your song. The first one after a break takes longer.');
      onCreated(data.song);
    } catch (error) {
      toast.error(error.response?.data?.msg ?? "Couldn't start the song");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardContent>
        <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
            <h2 className="text-xl font-semibold">Make a new song</h2>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Switch checked={form.instrumental} onCheckedChange={set('instrumental')} />
              Instrumental only
            </label>
          </div>
          {!form.instrumental && (
            <Field label="Lyrics" hint="Mark sections with [verse], [chorus] or [bridge]." className="sm:col-span-2">
              {(id) => (
                <Textarea id={id} rows={9} maxLength={4096} required value={form.lyrics}
                  onChange={(e) => set('lyrics')(e.target.value)}
                  placeholder={'[verse]\nFirst lines here\n\n[chorus]\nThe part that repeats'} />
              )}
            </Field>
          )}
          <SelectField label="Genre" value={form.genre} onChange={chooseGenre} options={GENRES} />
          <SelectField label="Length" value={form.seconds} onChange={set('seconds')} options={LENGTHS} />
          {!form.instrumental && (
            <>
              <SelectField label="Voice" value={form.voice} onChange={set('voice')} options={VOICES} />
              <SelectField label="Language" value={form.language} onChange={set('language')} options={LANGUAGES} />
            </>
          )}
          <fieldset className="sm:col-span-2">
            <legend className="mb-1 text-sm font-semibold">Instruments</legend>
            <p className="mb-2 text-xs text-muted-foreground">
              Filled in from the genre until you change them. They become the tracks in the editor.
            </p>
            <div className="flex flex-wrap gap-2">
              {INSTRUMENTS.map((name) => (
                <Toggle key={name} className="capitalize" pressed={form.instruments.includes(name)} onPressedChange={() => toggle(name)}>
                  {name}
                </Toggle>
              ))}
            </div>
          </fieldset>
          <Field label="Anything else" hint="Mood, tempo, era, how it should build." className="content-start">
            {(id) => <Input id={id} maxLength={300} value={form.description} onChange={(e) => set('description')(e.target.value)} />}
          </Field>
          <Field label="Title (optional)" hint="Shown in your song list." className="content-start">
            {(id) => <Input id={id} maxLength={100} value={form.title} onChange={(e) => set('title')(e.target.value)} />}
          </Field>
          <Button type="submit" size="lg" className="sm:col-span-2" disabled={busy}>
            {busy ? 'Sending…' : 'Make the song'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
