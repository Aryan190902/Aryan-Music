// The track editor: instruments and vocals down the left, their clips on a shared timeline,
// and the tools along the top.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { TooltipProvider } from '@/components/ui/tooltip';
import api from '@/lib/api';
import { cn } from '@/lib/utils';

import { clock, trackLabel } from '../options';
import AddTracks from './AddTracks';
import ChannelStrip from './ChannelStrip';
import Clip from './Clip';
import * as arrange from './clips';
import { createMixer, DEFAULTS } from './mixer';
import { COLOURS, partsOf } from './parts';
import { openMicrophone } from './recorder';
import Toolbar from './Toolbar';

const LONGEST = 300; // seconds a recording may run to
const SNAP = 0.25;
const ROW = 'flex h-28 border-b border-white/10';
const STRIP = 'sticky left-0 z-20 w-(--strip) shrink-0 border-r border-white/10 bg-[#221c1a]';

const NO_CLIPS = [];
const tickEvery = (pps) => [1, 2, 5, 10, 15, 30, 60].find((step) => step * pps >= 56) ?? 120;

/** Give it `key={song._id}` so each song starts fresh. */
export default function Editor({ song, onSong }) {
  const mixer = useRef(null);
  const requested = useRef(new Set()); // tracks already being loaded
  const unsaved = useRef(false);
  const scroller = useRef(null);
  const mic = useRef(null);
  const opening = useRef(false); // waiting for the browser to hand over the microphone

  const [buffers, setBuffers] = useState({});
  const [failed, setFailed] = useState({});
  const [history, dispatch] = useReducer((state, change) => change(state), arrange.emptyHistory);
  const [changes, setChanges] = useState(song.mix ?? {}); // only the faders that were touched
  const [solos, setSolos] = useState({});
  const [selected, setSelected] = useState(null); // { name, id }
  const [drag, setDrag] = useState(null); // { id, start } while a clip is being moved
  const [tool, setTool] = useState('select');
  const [snap, setSnap] = useState(true);
  const [pps, setPps] = useState(0); // pixels per second; 0 until the song's length is known
  const [playing, setPlaying] = useState(false);
  const [recording, setRecording] = useState(null); // { at } while the microphone is on
  const [time, setTime] = useState(0);
  const [splitting, setSplitting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const fromVocal = song.source === 'vocal'; // the "mix" is your own singing, with a backing made for it
  const stems = song.tracks.filter((t) => t.status === 'done').map((t) => t.name);
  const takes = song.takes ?? [];
  const names = ['mix', ...stems, ...takes.map((t) => t.id)];
  const taken = new Map(song.tracks.map((t) => [t.name, t.status]));
  const pending = song.tracks.filter((t) => t.status === 'working').map((t) => t.name);
  // A vocal's backing has to exist before it can be split.
  const backing = taken.get('backing');
  const suggested = !fromVocal || backing === 'done' ? partsOf(song)
    : backing === 'working' ? [] : [{ name: 'backing', detail: '', label: trackLabel('backing') }];
  const missing = suggested.filter((part) => !['done', 'working'].includes(taken.get(part.name)));

  const labelOf = (name) =>
    takes.find((t) => t.id === name)?.name ?? (fromVocal && name === 'mix' ? 'Your vocal' : trackLabel(name));
  // Once there are separate parts, what they were split from starts muted so nothing plays
  // twice: the full song, or a vocal's backing track. Your own vocal stays on.
  const whole = fromVocal ? 'backing' : 'mix';
  const hasParts = stems.some((stem) => stem !== 'backing');
  const settingsFor = (name) => ({ ...DEFAULTS, mute: name === whole && hasParts, ...changes[name] });
  const loaded = names.every((name) => buffers[name] || failed[name]);
  const ready = loaded && Object.keys(buffers).length > 0;
  const arrangement = history.present;
  const length = arrange.arrangementEnd(arrangement);
  const latest = useRef(); // for things that finish later, after more renders
  latest.current = { song, arrangement };

  // --- saving ---------------------------------------------------------------
  const save = () => {
    if (!unsaved.current) return;
    unsaved.current = false;
    const clips = { ...song.clips };
    for (const [name, list] of Object.entries(arrangement)) {
      clips[name] = list.map(({ start, offset, duration }) => ({ start, offset, duration }));
    }
    api.put(`/api/music/songs/${song._id}/mix`, { mix: changes, clips }).catch(() => toast.error("Couldn't save your changes"));
    onSong({ ...song, mix: changes, clips });
  };
  const saveNow = useRef(save);
  saveNow.current = save;

  useEffect(() => {
    mixer.current = createMixer();
    requested.current = new Set();
    return () => {
      saveNow.current();
      mic.current?.cancel();
      mixer.current.close();
    };
  }, []);

  useEffect(() => {
    if (!unsaved.current) return undefined;
    const timer = setTimeout(() => saveNow.current(), 800);
    return () => clearTimeout(timer);
  }, [changes, history]);

  // Editing waits while recording, so that the recording stays in time with what was heard.
  const edit = (next) => {
    if (mic.current || next === arrangement) return;
    unsaved.current = true;
    dispatch((state) => arrange.commit(state, next));
  };
  const step = (direction) => {
    if (mic.current) return;
    unsaved.current = true;
    setSelected(null);
    dispatch(direction);
  };

  // --- loading ----------------------------------------------------------------
  const addSound = useCallback((name, buffer, clips) => {
    setBuffers((old) => ({ ...old, [name]: buffer }));
    dispatch((state) => arrange.introduce(state, name, clips));
  }, []);

  useEffect(() => {
    for (const name of names) {
      if (requested.current.has(name)) continue;
      requested.current.add(name);
      const engine = mixer.current;
      api
        .get(`/api/music/songs/${song._id}/audio/${name}`, { responseType: 'arraybuffer' })
        .then(({ data }) => engine.decode(data))
        .then((buffer) => {
          if (engine !== mixer.current) return;
          const saved = song.clips?.[name];
          addSound(name, buffer, saved ? saved.map((clip) => ({ ...clip, id: arrange.newId() })) : [arrange.wholeClip(buffer.duration)]);
        })
        .catch(() => {
          if (engine !== mixer.current) return; // the editor was closed
          setFailed((old) => ({ ...old, [name]: true }));
          toast.error(`Couldn't load ${labelOf(name)}. Go back and open the song to try again.`);
        });
    }
  });

  // Keep what is heard in step with what is on screen.
  useEffect(() => {
    for (const name of names) {
      if (!buffers[name]) continue;
      mixer.current.set(name, { buffer: buffers[name], settings: settingsFor(name), solo: Boolean(solos[name]), clips: arrangement[name] ?? NO_CLIPS });
    }
  });

  // Fit the whole song on screen to begin with.
  useEffect(() => {
    if (pps || !loaded || !length || !scroller.current) return;
    const strip = window.matchMedia('(min-width: 768px)').matches ? 240 : 168;
    setPps(Math.min(80, Math.max(6, (scroller.current.clientWidth - strip - 24) / length)));
  }, [pps, loaded, length]);
  const scale = pps || 20;

  // --- transport --------------------------------------------------------------
  function stop() {
    mixer.current.pause();
    mixer.current.seek(0);
    setPlaying(false);
    setTime(0);
    if (scroller.current) scroller.current.scrollLeft = 0;
  }

  async function togglePlay() {
    if (recording || (!playing && !ready)) return;
    if (playing) {
      mixer.current.pause();
      setPlaying(false);
      return;
    }
    if (mixer.current.position() >= mixer.current.length()) mixer.current.seek(0);
    await mixer.current.play();
    setPlaying(true);
  }

  function seek(seconds) {
    if (recording) return;
    mixer.current.seek(seconds);
    setTime(mixer.current.position());
  }

  async function toggleRecord() {
    if (recording) return finishRecording();
    if (mic.current || opening.current || !ready) return undefined;
    const engine = mixer.current;
    opening.current = true;
    let microphone;
    try {
      microphone = await openMicrophone();
    } catch {
      toast.error('Allow the microphone in your browser to record');
      return undefined;
    } finally {
      opening.current = false;
    }
    if (engine !== mixer.current) return microphone.cancel(); // the editor was closed meanwhile
    mic.current = microphone;
    mixer.current.pause();
    await mixer.current.play();
    mic.current.start();
    // What you hear reaches you slightly late, so the recording is shifted back to match.
    setRecording({ at: mixer.current.clock() - mixer.current.latency() });
    setPlaying(true);
    return undefined;
  }

  async function finishRecording() {
    const { at } = recording;
    const recorder = mic.current;
    if (!recorder) return;
    mic.current = null;
    setRecording(null);
    mixer.current.pause();
    setPlaying(false);
    const blob = await recorder.stop();
    try {
      const buffer = await mixer.current.decode(await blob.arrayBuffer());
      const { data } = await api.post(`/api/music/songs/${song._id}/takes`, blob, { headers: { 'Content-Type': blob.type } });
      requested.current.add(data.take.id);
      const offset = Math.max(0, -at);
      unsaved.current = true;
      addSound(data.take.id, buffer, [{ id: arrange.newId(), start: Math.max(0, at), offset, duration: buffer.duration - offset }]);
      const now = latest.current.song;
      onSong({ ...now, takes: [...(now.takes ?? []), data.take] });
    } catch {
      // Don't lose what was just played: hand it over as a file.
      download(blob, `recording.${blob.type.split('/')[1]}`);
      toast.error("Couldn't save the recording, so it was downloaded to your computer");
    }
  }

  async function removeTake(id) {
    try {
      await api.delete(`/api/music/songs/${song._id}/takes/${id}`);
    } catch {
      toast.error("Couldn't delete the recording");
      return;
    }
    mixer.current.remove(id);
    dispatch((state) => arrange.forget(state, id));
    setBuffers(({ [id]: _gone, ...rest }) => rest);
    setChanges(({ [id]: _gone, ...rest }) => rest);
    const now = latest.current.song;
    const { [id]: _clips, ...clips } = now.clips ?? {};
    onSong({ ...now, clips, takes: now.takes.filter((t) => t.id !== id) });
  }

  // Move the playhead, and keep it in view.
  useEffect(() => {
    if (!playing) return undefined;
    let frame;
    const tick = () => {
      const engine = mixer.current;
      const now = engine.position();
      if (!mic.current && now >= engine.length()) {
        engine.pause();
        engine.seek(0);
        setPlaying(false);
        setTime(0);
        return;
      }
      setTime(now);
      const box = scroller.current;
      const x = now * scale;
      const visible = box.clientWidth - (window.matchMedia('(min-width: 768px)').matches ? 240 : 168);
      if (x < box.scrollLeft || x > box.scrollLeft + visible - 40) box.scrollLeft = Math.max(0, x - 40);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, scale]);

  useEffect(() => {
    if (recording && time - recording.at >= LONGEST) void finishRecording();
  });

  // --- editing ----------------------------------------------------------------
  const snapped = (seconds) => (snap ? Math.round(seconds / SNAP) * SNAP : seconds);
  const splitAtPlayhead = () => {
    const at = mixer.current.position();
    edit(selected ? arrange.splitClip(arrangement, selected.name, selected.id, at) : arrange.splitEverything(arrangement, at));
  };
  const copySelected = () => {
    if (!selected) return;
    const next = arrange.copyClip(arrangement, selected.name, selected.id);
    edit(next.arrangement);
    setSelected({ name: selected.name, id: next.id });
  };
  const deleteSelected = () => {
    if (!selected) return;
    edit(arrange.removeClip(arrangement, selected.name, selected.id));
    setSelected(null);
  };

  function pressClip(event, name, clip) {
    if (event.button !== 0) return;
    event.stopPropagation();
    // By finger, the first tap only picks the clip, so that swiping across it still scrolls.
    if (event.pointerType === 'touch' && tool === 'select' && selected?.id !== clip.id) {
      setSelected({ name, id: clip.id });
      return;
    }
    event.preventDefault();
    const box = event.currentTarget.getBoundingClientRect();
    if (tool === 'cut') {
      const at = snapped(clip.start + (event.clientX - box.left) / scale);
      edit(arrange.splitClip(arrangement, name, clip.id, at));
      setSelected(null);
      return;
    }
    setSelected({ name, id: clip.id });
    const from = event.clientX;
    let start = null;
    const move = (e) => {
      if (start === null && Math.abs(e.clientX - from) < 3) return; // a click, not a drag
      start = Math.max(0, snapped(clip.start + (e.clientX - from) / scale));
      setDrag({ id: clip.id, start });
    };
    const up = (e) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      setDrag(null);
      if (start !== null && e.type === 'pointerup') edit(arrange.moveClip(latest.current.arrangement, name, clip.id, start));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  const timeAt = (event) => Math.max(0, (event.clientX - event.currentTarget.getBoundingClientRect().left) / scale);

  async function split(tracks) {
    setSplitting(true);
    try {
      const { data } = await api.post(`/api/music/songs/${song._id}/tracks`, { tracks });
      onSong(data.song);
      return true;
    } catch (error) {
      toast.error(error.response?.data?.msg ?? "Couldn't split the song");
      return false;
    } finally {
      setSplitting(false);
    }
  }

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function exportMix() {
    setExporting(true);
    try {
      download(await mixer.current.render(), `${song.title.replace(/[^\p{L}\p{N}]+/gu, '-') || 'song'}-mix.wav`);
    } catch {
      toast.error("Couldn't export the mix. Is there anything on the timeline?");
    } finally {
      setExporting(false);
    }
  }

  // --- keyboard shortcuts -----------------------------------------------------
  const keys = useRef(null);
  keys.current = (event) => {
    if (event.target.closest?.('input, textarea, [role=dialog], [role=alertdialog], [data-radix-popper-content-wrapper]')) return;
    const command = event.metaKey || event.ctrlKey;
    const key = event.key.toLowerCase();
    const actions = command
      ? { z: () => step(event.shiftKey ? arrange.redo : arrange.undo), d: copySelected }
      : { ' ': togglePlay, v: () => setTool('select'), c: () => setTool('cut'), s: splitAtPlayhead, r: toggleRecord, delete: deleteSelected, backspace: deleteSelected };
    if (!actions[key] || (event.repeat && key === ' ')) return;
    event.preventDefault();
    void actions[key]();
  };
  useEffect(() => {
    const down = (event) => keys.current(event);
    // Stops Space from also pressing whichever button was clicked last.
    const up = (event) => event.key === ' ' && event.target.closest?.('[data-editor] button') && event.preventDefault();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // --- drawing ----------------------------------------------------------------
  const seconds = Math.max(length, time, song.seconds ?? 0) + 8;
  const width = seconds * scale;
  const every = tickEvery(scale);
  const grid = { width, backgroundImage: `repeating-linear-gradient(to right, rgb(255 255 255 / 0.08) 0 1px, transparent 1px ${every * scale}px)` };
  const anySolo = names.some((name) => solos[name]);
  const colourOf = (name) => COLOURS[Math.max(0, [...names, ...pending].indexOf(name)) % COLOURS.length];

  return (
    <TooltipProvider delayDuration={300}>
      <div data-editor className="overflow-hidden rounded-2xl bg-stage text-white shadow-lg">
        <Toolbar
          playing={playing} recording={Boolean(recording)} ready={ready} time={time} tool={tool} snap={snap}
          hasSelection={Boolean(selected)} canUndo={history.past.length > 0} canRedo={history.future.length > 0} exporting={exporting}
          onPlay={togglePlay} onStop={recording ? finishRecording : stop} onRecord={toggleRecord} onTool={setTool}
          onSnap={() => setSnap(!snap)} onSplit={splitAtPlayhead} onCopy={copySelected} onDelete={deleteSelected}
          onUndo={() => step(arrange.undo)} onRedo={() => step(arrange.redo)}
          onZoom={(factor) => setPps(Math.min(200, Math.max(4, scale * factor)))} onExport={exportMix}
        >
          {(!fromVocal || backing === 'done') && <AddTracks taken={taken} busy={splitting} onSplit={split} fromVocal={fromVocal} />}
        </Toolbar>

        <div ref={scroller} data-timeline className="relative max-h-[calc(100dvh-17rem)] min-h-96 overflow-auto [--strip:168px] md:[--strip:240px]">
          <div className="relative min-w-full" style={{ width: `calc(var(--strip) + ${width}px)` }}>
            {/* ruler */}
            <div className="sticky top-0 z-30 flex h-8 border-b border-white/10 bg-[#1b1614]">
              <div className={cn(STRIP, 'flex items-center bg-[#1b1614] px-3 text-[11px] font-semibold tracking-wide text-white/50 uppercase')}>
                Instruments &amp; vocals
              </div>
              <div
                role="slider" tabIndex={0} aria-label="Timeline position" aria-valuemin={0} aria-valuemax={Math.round(seconds)} aria-valuenow={Math.round(time)}
                className="relative cursor-pointer touch-none select-none" style={grid}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  seek(snapped(timeAt(e)));
                }}
                onPointerMove={(e) => e.buttons === 1 && seek(snapped(timeAt(e)))}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight') seek(time + 1);
                  if (e.key === 'ArrowLeft') seek(time - 1);
                }}
              >
                {Array.from({ length: Math.ceil(seconds / every) }, (_, i) => (
                  <span key={i} className="pointer-events-none absolute top-2 pl-1 text-[10px] text-white/50 tabular-nums" style={{ left: i * every * scale }}>
                    {clock(i * every)}
                  </span>
                ))}
              </div>
            </div>

            {names.map((name) => {
              const settings = settingsFor(name);
              const quiet = settings.mute || (anySolo && !solos[name]);
              const colour = colourOf(name);
              return (
                <div key={name} className={ROW} data-track={labelOf(name)}>
                  <div className={STRIP}>
                    <ChannelStrip
                      label={labelOf(name)} colour={colour} settings={settings} solo={Boolean(solos[name])}
                      detail={suggested.find((p) => p.name === name)?.detail}
                      onChange={(next) => {
                        unsaved.current = true;
                        setChanges((old) => ({ ...old, [name]: next }));
                      }}
                      onSolo={() => setSolos((old) => ({ ...old, [name]: !old[name] }))}
                      onDelete={name.startsWith('take-') ? () => removeTake(name) : undefined}
                    />
                  </div>
                  <div
                    data-lane className={cn('relative transition-opacity', quiet && 'opacity-35')} style={grid}
                    onPointerDown={(e) => {
                      setSelected(null);
                      seek(snapped(timeAt(e)));
                    }}
                  >
                    {buffers[name] ? (
                      (arrangement[name] ?? []).map((clip) => (
                        <Clip
                          key={clip.id} clip={drag?.id === clip.id ? { ...clip, start: drag.start } : clip} label={labelOf(name)}
                          buffer={buffers[name]} colour={colour} pps={scale} tool={tool} selected={selected?.id === clip.id}
                          onPointerDown={(e) => pressClip(e, name, clip)}
                        />
                      ))
                    ) : (
                      <p className="sticky left-(--strip) flex h-full w-fit items-center gap-2 px-3 text-xs text-white/60">
                        {failed[name] ? 'Could not load' : <><Loader2 className="size-3.5 animate-spin" /> Loading…</>}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}

            {recording && (
              <div className={ROW}>
                <div className={cn(STRIP, 'flex items-center gap-2 px-3 text-sm font-semibold')}>
                  <span className="size-2.5 animate-pulse rounded-full bg-red-500" /> Recording…
                </div>
                <div className="relative" style={grid}>
                  <div className="absolute top-1.5 bottom-1.5 rounded-md border border-red-500 bg-red-500/30"
                    style={{ left: Math.max(0, recording.at) * scale, width: Math.max(0, time - recording.at) * scale }} />
                </div>
              </div>
            )}

            {pending.map((name) => (
              <div key={name} className={cn(ROW, 'h-16')}>
                <div className={cn(STRIP, 'flex items-center gap-2 px-3 text-[13px] font-semibold')}>
                  <Loader2 className="size-3.5 animate-spin" /> {trackLabel(name)}
                </div>
                <div style={grid}>
                  <p className="sticky left-(--strip) flex h-full w-fit items-center px-3 text-xs text-white/55">{name === 'backing' ? 'Being made to fit your vocal…' : fromVocal ? 'Being split from the backing…' : 'Being split from the song…'}</p>
                </div>
              </div>
            ))}

            {missing.map((part) => (
              <div key={part.name} className={cn(ROW, 'h-14')}>
                <div className={cn(STRIP, 'flex items-center gap-2 px-3')}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-white/70">{part.label}</span>
                    <span className="block truncate text-[11px] text-white/45 capitalize">{part.detail}</span>
                  </span>
                  <Button variant="stage" size="sm" className="h-7 rounded-md border-white/20 px-2.5 text-xs" disabled={splitting}
                    aria-label={`${part.name === 'backing' ? 'Make' : 'Split out'} ${part.label}`} onClick={() => split([part.name])}>
                    {part.name === 'backing' ? 'Retry' : 'Split'}
                  </Button>
                </div>
                <div style={grid}>
                  <p className="sticky left-(--strip) flex h-full w-fit items-center px-3 text-xs text-white/40">{taken.get(part.name) === 'failed' ? "That didn't work. Try again."
                      : part.name === 'backing' ? 'Not made yet' : `Not split from the ${fromVocal ? 'backing' : 'song'} yet`}</p>
                </div>
              </div>
            ))}

            {/* playhead */}
            <div aria-hidden className="pointer-events-none absolute top-0 bottom-0 z-10 w-px bg-emerald-300"
              style={{ left: `calc(var(--strip) + ${time * scale}px)` }} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-white/10 bg-[#221c1a] px-3 py-2 text-xs text-white/55">
          {missing.length > 1 && (
            <Button size="sm" className="h-8 rounded-lg text-xs" disabled={splitting} onClick={() => split(missing.map((p) => p.name))}>
              {fromVocal ? `Split the backing into ${missing.length} tracks` : `Split all ${missing.length} parts you chose`}
            </Button>
          )}
          <span>Space plays. C cuts, V moves, S splits at the playhead. Wear headphones when you record.</span>
          <span className="ml-auto tabular-nums">Length {clock(length)}</span>
        </div>
      </div>
    </TooltipProvider>
  );
}
