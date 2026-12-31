import { useEffect, useState } from 'react';
import { Loader2, Music, Play, SlidersHorizontal, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';
import { formatDate } from '@/lib/format';

import AudioPlayer from './AudioPlayer';
import { clock, lengthLabel } from './options';

const STATUS = {
  working: { variant: 'secondary', label: 'Making…' },
  done: { variant: 'success', label: 'Ready' },
  failed: { variant: 'outline', label: 'Failed', className: 'border-destructive/40 text-destructive' },
};

/** One row in the song list, laid out like the lesson list. */
export default function SongCard({ song, onEdit, onDelete }) {
  const [src, setSrc] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);

  // The audio is behind the admin login, so fetch it here instead of pointing <audio> at it.
  async function load() {
    setLoading(true);
    try {
      const { data } = await api.get(`/api/music/songs/${song._id}/audio/mix`, { responseType: 'blob' });
      setSrc(URL.createObjectURL(data));
    } catch {
      toast.error("Couldn't load the song");
    } finally {
      setLoading(false);
    }
  }

  const vocal = song.source === 'vocal';
  const adding = vocal && song.tracks.some((t) => t.name === 'backing' && t.status === 'working');
  const status = adding ? { variant: 'secondary', label: 'Making backing…' } : STATUS[song.status];
  return (
    <li className="grid gap-3 rounded-2xl border bg-card p-4 shadow-sm">
      <div className="flex items-start gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          {song.status === 'working' ? <Loader2 className="size-5 animate-spin" /> : <Music className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg leading-snug font-semibold break-words">{song.title}</h3>
            <Badge variant={status.variant} className={status.className}>{status.label}</Badge>
          </div>
          <p className="text-sm text-muted-foreground break-words">{song.caption}</p>
          <p className="text-xs text-muted-foreground">
            {vocal ? `Your vocal, ${clock(song.seconds)}` : lengthLabel(song.seconds)} · {formatDate(song.createdAt)}
          </p>
          {song.status === 'working' && <p className="mt-2 text-sm">This can take a few minutes. You can leave the page.</p>}
          {song.status === 'failed' && (
            <div className="mt-2 text-sm">
              <p className="text-destructive">This song couldn&apos;t be made. Delete it and try again.</p>
              {song.error && (
                <details className="text-xs text-muted-foreground">
                  <summary className="cursor-pointer">What went wrong</summary>
                  <p className="break-words">{song.error}</p>
                </details>
              )}
            </div>
          )}
        </div>
        <ConfirmDialog
          trigger={
            <Button variant="ghost" size="icon" className="size-9 text-muted-foreground hover:text-destructive" aria-label={`Delete ${song.title}`}>
              <Trash2 />
            </Button>
          }
          title="Delete this song?"
          description={`${song.title} and its tracks will be removed. This can't be undone.`}
          confirmLabel="Delete"
          destructive
          onConfirm={onDelete}
        />
      </div>
      {src && <AudioPlayer src={src} title={song.title} />}
      {song.status === 'done' && (
        <div className="flex flex-wrap justify-end gap-2">
          {!src && (
            <Button size="sm" variant="outline" onClick={load} disabled={loading}>
              <Play /> {loading ? 'Loading…' : vocal ? 'Play vocal' : 'Play'}
            </Button>
          )}
          <Button size="sm" onClick={onEdit}><SlidersHorizontal /> Edit tracks</Button>
        </div>
      )}
    </li>
  );
}
