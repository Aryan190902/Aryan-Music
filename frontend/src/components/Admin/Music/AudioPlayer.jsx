import { useRef, useState } from 'react';
import { Download, Pause, Play } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';

import { clock } from './options';

/** A player that matches the rest of the site. */
export default function AudioPlayer({ src, title, autoPlay = true }) {
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  return (
    <div className="flex items-center gap-3 rounded-full border bg-background py-1.5 pr-2 pl-1.5">
      <audio
        ref={audio} src={src} autoPlay={autoPlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
      />
      <Button type="button" size="icon" className="size-9" aria-label={playing ? `Pause ${title}` : `Resume ${title}`}
        onClick={() => (playing ? audio.current.pause() : audio.current.play())}>
        {playing ? <Pause /> : <Play />}
      </Button>
      <Slider thumbLabel="Position in the song" min={0} max={duration || 1} step={0.1} value={[time]}
        onValueChange={([value]) => {
          audio.current.currentTime = value;
          setTime(value);
        }} />
      <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">{clock(time)} / {clock(duration)}</span>
      <Button asChild variant="ghost" size="icon" className="size-9">
        <a href={src} download={`${title}.mp3`} aria-label={`Download ${title}`}><Download /></a>
      </Button>
    </div>
  );
}
