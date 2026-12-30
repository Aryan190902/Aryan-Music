import { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, Square, X } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import api from '@/lib/api';

import Chip from './Chip';
import { createMixer, DEFAULTS, peaks } from './mixer';
import { TRACKS, trackLabel } from './options';
import TrackLane from './TrackLane';

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** The track editor for one finished song. Give it `key={song._id}` so each song starts fresh. */
export default function StemEditor({ song, onSong, onClose }) {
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
  const loaded = names.every((name) => waves[name] || failed[name]);

  return (
    <section aria-label={`Editing ${song.title}`} className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-2xl font-semibold break-words">{song.title}</h2>
        <Button variant="ghost" size="sm" onClick={onClose}><X /> Close editor</Button>
      </div>

      <div className="rounded-2xl border bg-card p-4">
        <p className="mb-1 text-sm font-semibold">Split into tracks</p>
        <p className="mb-3 text-xs text-muted-foreground">
          The model rebuilds each part from the song, so expect a close match rather than an exact split.
          Every split uses GPU time.
        </p>
        <div className="flex flex-wrap gap-2">
          {TRACKS.map(([name, label]) => {
            const status = taken.get(name);
            return (
              <Chip key={name} pressed={wanted.includes(name)} disabled={status === 'working' || status === 'done'}
                onClick={() => setWanted((old) => (old.includes(name) ? old.filter((n) => n !== name) : [...old, name]))}>
                {label}
                {status === 'working' && ' (splitting…)'}
                {status === 'done' && ' ✓'}
                {status === 'failed' && ' (failed, try again)'}
              </Chip>
            );
          })}
        </div>
        <Button size="sm" className="mt-3" disabled={!wanted.length || splitting} onClick={split}>
          {splitting ? 'Starting…' : 'Split selected'}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={toggle} disabled={!loaded && !playing}>
          {playing ? <Pause /> : <Play />} {playing ? 'Pause' : 'Play'}
        </Button>
        <Button variant="outline" size="icon" onClick={stop} aria-label="Stop"><Square /></Button>
        <span className="text-sm tabular-nums">{clock(time)} / {clock(duration)}</span>
        <Button variant="outline" className="ml-auto" onClick={download} disabled={!loaded || exporting}>
          <Download /> {exporting ? 'Exporting…' : 'Download mix'}
        </Button>
      </div>

      <ul className="grid gap-3">
        {names.map((name) => (
          <TrackLane key={name} name={name} settings={settingsFor(name)} solo={Boolean(solos[name])}
            peaks={waves[name]} failed={failed[name]} progress={duration ? Math.min(time / duration, 1) : 0}
            onChange={change(name)} onSolo={() => setSolos((old) => ({ ...old, [name]: !old[name] }))} onSeek={seek} />
        ))}
      </ul>
    </section>
  );
}
