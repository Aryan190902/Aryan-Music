import { useEffect, useRef, useState } from 'react';
import { Check, Download, Pause, Play, Scissors, Square } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Toggle } from '@/components/ui/toggle';
import api from '@/lib/api';

import { createMixer, DEFAULTS, peaks } from './mixer';
import { clock, TRACKS, trackLabel } from './options';
import TrackLane, { PendingLane } from './TrackLane';

/** The track editor for one finished song. Give it `key={song._id}` so each song starts fresh. */
export default function StemEditor({ song, onSong }) {
  const mixer = useRef(null);
  const requested = useRef(new Set()); // tracks already being loaded
  const unsaved = useRef(null);
  const [changes, setChanges] = useState(song.mix ?? {}); // only the faders that were touched
  const [solos, setSolos] = useState({});
  const [waves, setWaves] = useState({});
  const [failed, setFailed] = useState({}); // tracks whose audio couldn't be loaded
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [wanted, setWanted] = useState([]);
  const [splitting, setSplitting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const ready = song.tracks.filter((t) => t.status === 'done').map((t) => t.name);
  const names = ['mix', ...ready];
  // Once there are separate tracks, the full song starts muted so nothing plays twice.
  const settingsFor = (name) => ({ ...DEFAULTS, mute: name === 'mix' && ready.length > 0, ...changes[name] });
  const duration = mixer.current?.duration() ?? 0;

  const save = () => {
    if (!unsaved.current) return;
    const mix = unsaved.current;
    unsaved.current = null;
    api.put(`/api/music/songs/${song._id}/mix`, { mix }).catch(() => toast.error("Couldn't save the mix"));
    onSong({ ...song, mix });
  };
  const saveNow = useRef(save);
  saveNow.current = save;

  useEffect(() => {
    mixer.current = createMixer();
    requested.current = new Set();
    return () => {
      saveNow.current();
      mixer.current.close();
    };
  }, []);

  // Fetch and decode any track that has appeared.
  useEffect(() => {
    for (const name of names) {
      if (requested.current.has(name)) continue;
      requested.current.add(name);
      const engine = mixer.current;
      api
        .get(`/api/music/songs/${song._id}/audio/${name}`, { responseType: 'arraybuffer' })
        .then(({ data }) => engine.add(name, data, settingsFor(name), Boolean(solos[name])))
        .then((buffer) => setWaves((old) => ({ ...old, [name]: peaks(buffer) })))
        .catch(() => {
          if (engine !== mixer.current) return; // the editor was closed
          setFailed((old) => ({ ...old, [name]: true }));
          toast.error(`Couldn't load ${trackLabel(name)}. Close the editor and open it to try again.`);
        });
    }
  });

  // Push fader changes to whatever is playing.
  useEffect(() => {
    for (const name of names) mixer.current.update(name, settingsFor(name), Boolean(solos[name]));
  });

  // Save a moment after the faders stop moving.
  useEffect(() => {
    if (!unsaved.current) return undefined;
    const timer = setTimeout(() => saveNow.current(), 800);
    return () => clearTimeout(timer);
  }, [changes]);

  // Move the playhead.
  useEffect(() => {
    if (!playing) return undefined;
    let frame;
    const tick = () => {
      const engine = mixer.current;
      if (engine.position() >= engine.duration()) {
        engine.pause();
        engine.seek(0);
        setPlaying(false);
        setTime(0);
        return;
      }
      setTime(engine.position());
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const change = (name) => (settings) => {
    const next = { ...changes, [name]: settings };
    unsaved.current = next;
    setChanges(next);
  };

  async function toggle() {
    if (playing) mixer.current.pause();
    else await mixer.current.play();
    setPlaying(!playing);
  }

  function stop() {
    mixer.current.pause();
    mixer.current.seek(0);
    setPlaying(false);
    setTime(0);
  }

  function seek(fraction) {
    mixer.current.seek(fraction * mixer.current.duration());
    setTime(mixer.current.position());
  }

  async function download() {
    setExporting(true);
    try {
      const url = URL.createObjectURL(await mixer.current.render());
      const link = document.createElement('a');
      link.href = url;
      link.download = `${song.title.replace(/[^\p{L}\p{N}]+/gu, '-') || 'song'}-mix.wav`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      toast.error("Couldn't export the mix");
    } finally {
      setExporting(false);
    }
  }

  async function split() {
    setSplitting(true);
    try {
      const { data } = await api.post(`/api/music/songs/${song._id}/tracks`, { tracks: wanted });
      onSong(data.song);
      setWanted([]);
    } catch (error) {
      toast.error(error.response?.data?.msg ?? "Couldn't split the song");
    } finally {
      setSplitting(false);
    }
  }

  const taken = new Map(song.tracks.map((t) => [t.name, t.status]));
  const pending = song.tracks.filter((t) => t.status === 'working').map((t) => t.name);
  const loaded = names.every((name) => waves[name] || failed[name]);
  const anySolo = names.some((name) => solos[name]);

  return (
    <div className="grid gap-4">
      <Card>
        <div className="flex flex-wrap items-center gap-3 p-4">
          <Button onClick={toggle} disabled={!loaded && !playing}>
            {playing ? <Pause /> : <Play />} {playing ? 'Pause' : 'Play'}
          </Button>
          <Button variant="outline" size="icon" onClick={stop} aria-label="Stop"><Square /></Button>
          <span className="text-sm text-muted-foreground tabular-nums">{clock(time)} / {clock(duration)}</span>
          {/* Icon only on a phone, so the controls stay on one line. */}
          <Button variant="outline" className="ml-auto w-10 px-0 sm:w-auto sm:px-5" onClick={download}
            disabled={!loaded || exporting} aria-label="Download mix">
            <Download /> <span className="hidden sm:inline">{exporting ? 'Exporting…' : 'Download mix'}</span>
          </Button>
        </div>
      </Card>

      {names.map((name) => {
        const settings = settingsFor(name);
        return (
          <TrackLane key={name} name={name} settings={settings} solo={Boolean(solos[name])}
            silenced={settings.mute || (anySolo && !solos[name])}
            note={name === 'mix' && ready.length > 0 && settings.mute ? 'Muted so nothing plays twice.' : ''}
            peaks={waves[name]} failed={failed[name]} progress={duration ? Math.min(time / duration, 1) : 0}
            onChange={change(name)} onSolo={() => setSolos((old) => ({ ...old, [name]: !old[name] }))} onSeek={seek} />
        );
      })}
      {pending.map((name) => <PendingLane key={name} name={name} />)}

      <Card>
        <CardContent>
          <h2 className="text-xl font-semibold">Split into tracks</h2>
          <p className="mt-1 mb-4 text-sm text-muted-foreground">
            Pick the parts you want to mix on their own. The model rebuilds each one from the song, so it is a close
            match, not an exact split.
          </p>
          <div className="flex flex-wrap gap-2">
            {TRACKS.map(([name, label]) => {
              const status = taken.get(name);
              return (
                <Toggle key={name} pressed={wanted.includes(name)} disabled={status === 'working' || status === 'done'}
                  onPressedChange={(on) => setWanted((old) => (on ? [...old, name] : old.filter((n) => n !== name)))}>
                  {status === 'done' && <Check />}
                  {label}
                  {status === 'failed' && ' (try again)'}
                </Toggle>
              );
            })}
          </div>
          <Button className="mt-4" disabled={!wanted.length || splitting} onClick={split}>
            <Scissors />
            {splitting ? 'Starting…' : wanted.length ? `Split ${wanted.length} track${wanted.length > 1 ? 's' : ''}` : 'Split tracks'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
