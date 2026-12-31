import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import AudioPlayer from './AudioPlayer';
import { openMicrophone, startClick } from './editor/recorder';
import { clock } from './options';

const LONGEST = 300; // seconds
const LARGEST = 60 * 1024 * 1024; // five minutes of WAV is about 50 MB

/** Get one vocal, from a file or the microphone. `value` is { blob, name } or null.
 *  With a tempo (`bpm`), a click plays while recording. */
export default function VocalInput({ value, onChange, bpm }) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [over, setOver] = useState(false);
  const [src, setSrc] = useState('');
  const mic = useRef(null);
  const click = useRef(null);
  const file = useRef(null);
  const alive = useRef(true);

  useEffect(() => {
    if (!value) return setSrc('');
    const url = URL.createObjectURL(value.blob);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      mic.current?.cancel();
      click.current?.();
    };
  }, []);

  useEffect(() => {
    if (!recording) return undefined;
    const started = Date.now();
    const timer = setInterval(() => {
      const passed = (Date.now() - started) / 1000;
      setSeconds(passed);
      if (passed >= LONGEST) void stop();
    }, 250);
    return () => clearInterval(timer);
  }, [recording]);

  function take(chosen) {
    if (!chosen) return;
    if (!chosen.type.startsWith('audio/')) return toast.error('Choose an audio file');
    if (chosen.size > LARGEST) return toast.error('That file is over 60 MB');
    onChange({ blob: chosen, name: chosen.name });
  }

  async function record() {
    if (mic.current) return;
    try {
      const microphone = await openMicrophone();
      if (!alive.current) return microphone.cancel();
      mic.current = microphone;
      microphone.start();
      click.current = bpm >= 40 && bpm <= 240 ? startClick(bpm) : null;
      setSeconds(0);
      setRecording(true);
    } catch {
      toast.error('Allow the microphone in your browser to record');
    }
  }

  async function stop() {
    const recorder = mic.current;
    if (!recorder) return;
    mic.current = null;
    click.current?.();
    click.current = null;
    setRecording(false);
    onChange({ blob: await recorder.stop(), name: 'My recording' });
  }

  if (value) {
    return (
      <div className="grid gap-2 rounded-2xl border bg-muted/40 p-3">
        <div className="flex items-center gap-2">
          <Mic className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{value.name}</span>
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}><Trash2 /> Remove</Button>
        </div>
        {src && <AudioPlayer src={src} title={value.name} autoPlay={false} />}
      </div>
    );
  }

  if (recording) {
    return (
      <div className="flex flex-wrap items-center justify-center gap-4 rounded-2xl border border-destructive/40 bg-destructive/5 px-4 py-8">
        <span className="size-3 animate-pulse rounded-full bg-destructive" />
        <output aria-label="Recording time" className="font-mono text-2xl font-semibold tabular-nums">{clock(seconds)}</output>
        <span className="text-sm text-muted-foreground">of 5:00</span>
        <Button type="button" onClick={stop}><Square className="fill-current" /> Stop</Button>
      </div>
    );
  }

  return (
    <div
      className={cn('grid justify-items-center gap-3 rounded-2xl border border-dashed px-4 py-8 text-center', over && 'border-primary bg-primary/5')}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        take(e.dataTransfer.files[0]);
      }}
    >
      <div className="flex flex-wrap justify-center gap-3">
        <Button type="button" variant="outline" onClick={() => file.current.click()}><Upload /> Upload a file</Button>
        <Button type="button" onClick={record}><Mic /> Record now</Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Or drop a file here. 10 seconds to 5 minutes. A voice with no music behind it works best.
      </p>
      <input ref={file} type="file" accept="audio/*" hidden onChange={(e) => {
        take(e.target.files[0]);
        e.target.value = '';
      }} />
    </div>
  );
}
