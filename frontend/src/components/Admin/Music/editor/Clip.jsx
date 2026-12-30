import { memo, useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';

import { PEAKS_PER_SECOND, peaks } from './mixer';

const Waveform = memo(function Waveform({ buffer, offset, duration, width, colour }) {
  const canvas = useRef(null);
  const pixels = Math.max(1, Math.min(Math.round(width), 8000));
  useEffect(() => {
    const context = canvas.current.getContext('2d');
    const { height } = canvas.current;
    const data = peaks(buffer);
    context.clearRect(0, 0, pixels, height);
    context.fillStyle = colour;
    const perPixel = (duration * PEAKS_PER_SECOND) / pixels;
    for (let x = 0; x < pixels; x += 1) {
      const from = Math.floor(offset * PEAKS_PER_SECOND + x * perPixel);
      const to = Math.max(from + 1, Math.floor(offset * PEAKS_PER_SECOND + (x + 1) * perPixel));
      let peak = 0;
      for (let i = from; i < to && i < data.length; i += 1) peak = Math.max(peak, data[i]);
      const bar = Math.max(1, Math.min(peak, 1) * height);
      context.fillRect(x, (height - bar) / 2, 1, bar);
    }
  }, [buffer, offset, duration, pixels, colour]);
  return <canvas ref={canvas} width={pixels} height={72} className="h-full w-full" />;
});

/** One piece of audio on the timeline. */
export default function Clip({ clip, label, buffer, colour, pps, selected, tool, onPointerDown }) {
  const width = clip.duration * pps;
  return (
    <div
      role="button"
      aria-label={`${label} clip from ${clip.start.toFixed(1)} to ${(clip.start + clip.duration).toFixed(1)} seconds`}
      aria-pressed={selected}
      data-clip
      className={cn(
        'absolute top-1.5 bottom-1.5 overflow-hidden rounded-md border select-none',
        tool === 'cut' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing',
        selected ? 'touch-none ring-2 ring-white' : ''
      )}
      style={{ left: clip.start * pps, width, borderColor: colour, background: `${colour}26` }}
      onPointerDown={onPointerDown}
    >
      <span className="pointer-events-none absolute top-0 left-0 max-w-full truncate px-1 text-[10px] font-semibold text-white/90"
        style={{ background: `${colour}55` }}>
        {label}
      </span>
      <div className="pointer-events-none h-full pt-2">
        <Waveform buffer={buffer} offset={clip.offset} duration={clip.duration} width={width} colour={colour} />
      </div>
    </div>
  );
}
