import { useEffect, useState } from 'react';
import { Play, SlidersHorizontal, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import api from '@/lib/api';
import { formatDate } from '@/lib/format';

const STATUS = { working: ['secondary', 'Making…'], done: ['success', 'Ready'], failed: ['outline', 'Failed'] };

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

  const [variant, label] = STATUS[song.status];
  return (
    <Card>
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold break-words">{song.title}</h3>
          <Badge variant={variant}>{label}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">{song.caption} · {song.seconds}s · {formatDate(song.createdAt)}</p>
        {song.error && <p className="text-sm text-destructive">{song.error}</p>}
        {src && <audio controls autoPlay src={src} className="w-full" />}
        <div className="flex flex-wrap items-center gap-2">
          {song.status === 'done' && !src && (
            <Button size="sm" variant="outline" onClick={load} disabled={loading}>
              <Play /> {loading ? 'Loading…' : 'Play'}
            </Button>
          )}
          {song.status === 'done' && (
            <Button size="sm" onClick={onEdit}><SlidersHorizontal /> Edit tracks</Button>
          )}
          <ConfirmDialog
            trigger={
              <Button variant="ghost" size="icon" className="ml-auto size-9 text-muted-foreground hover:text-destructive" aria-label={`Delete ${song.title}`}>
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
      </CardContent>
    </Card>
  );
}
