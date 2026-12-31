import { Circle, Copy, Download, Magnet, MousePointer2, Pause, Play, Redo2, Scissors, Square, SquareSplitHorizontal, Trash2, Undo2, ZoomIn, ZoomOut } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Hint } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

function Tool({ label, shortcut, active, className, children, ...props }) {
  return (
    <Hint label={label} shortcut={shortcut}>
      <Button variant="stage" size="icon" aria-label={label} aria-pressed={active}
        className={cn('size-9 rounded-lg border-white/15 disabled:opacity-100 disabled:text-white/30', active && 'border-primary bg-primary hover:bg-primary/90', className)} {...props}>
        {children}
      </Button>
    </Hint>
  );
}

const Group = ({ children }) => <div className="flex items-center gap-1">{children}</div>;

const stamp = (seconds) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;

/** The strip of tools across the top. */
export default function Toolbar({
  playing, recording, ready, time, tool, snap, hasSelection, canUndo, canRedo, exporting,
  onPlay, onStop, onRecord, onTool, onSnap, onSplit, onCopy, onDelete, onUndo, onRedo, onZoom, onExport, children,
}) {
  return (
    <div role="toolbar" aria-label="Editor tools" className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/10 bg-[#221c1a] p-2">
      <Group>
        <Tool label={playing ? 'Pause' : 'Play'} shortcut="Space" onClick={onPlay} disabled={(!ready && !playing) || recording}>
          {playing && !recording ? <Pause /> : <Play />}
        </Tool>
        <Tool label="Stop" onClick={onStop}><Square /></Tool>
        <Tool label={recording ? 'Stop recording' : 'Record from your microphone'} shortcut="R" onClick={onRecord}
          disabled={!ready && !recording} className={recording ? 'border-red-500 bg-red-600 hover:bg-red-600' : ''}>
          <Circle className={cn('fill-current', recording ? 'animate-pulse' : 'text-red-500')} />
        </Tool>
      </Group>
      <output aria-label="Playhead time" className="min-w-24 rounded-lg bg-black/40 px-2.5 py-1.5 text-center font-mono text-sm text-emerald-300 tabular-nums">
        {stamp(time)}
      </output>
      <Group>
        <Tool label="Select and move" shortcut="V" active={tool === 'select'} onClick={() => onTool('select')}><MousePointer2 /></Tool>
        <Tool label="Cut tool: click a clip" shortcut="C" active={tool === 'cut'} onClick={() => onTool('cut')}><Scissors /></Tool>
        <Tool label="Split at the playhead" shortcut="S" onClick={onSplit}><SquareSplitHorizontal /></Tool>
        <Tool label="Copy clip" shortcut="⌘D" onClick={onCopy} disabled={!hasSelection}><Copy /></Tool>
        <Tool label="Delete clip" shortcut="⌫" onClick={onDelete} disabled={!hasSelection}><Trash2 /></Tool>
      </Group>
      <Group>
        <Tool label="Undo" shortcut="⌘Z" onClick={onUndo} disabled={!canUndo}><Undo2 /></Tool>
        <Tool label="Redo" shortcut="⇧⌘Z" onClick={onRedo} disabled={!canRedo}><Redo2 /></Tool>
      </Group>
      <Group>
        <Tool label="Snap to quarter seconds" active={snap} onClick={onSnap}><Magnet /></Tool>
        <Tool label="Zoom out" onClick={() => onZoom(1 / 1.5)}><ZoomOut /></Tool>
        <Tool label="Zoom in" onClick={() => onZoom(1.5)}><ZoomIn /></Tool>
      </Group>
      <div className="ml-auto flex items-center gap-2">
        {children}
        <Button variant="stage" size="sm" className="h-9 rounded-lg border-white/15" onClick={onExport} disabled={!ready || exporting}>
          <Download /> {exporting ? 'Exporting…' : 'Export'}
        </Button>
      </div>
    </div>
  );
}
