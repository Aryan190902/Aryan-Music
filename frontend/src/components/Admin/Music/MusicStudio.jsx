import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

import Page from '@/components/common/Page';
import PageHeader from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';

import SongCard from './SongCard';
import SongForm from './SongForm';
import StemEditor from './StemEditor';

const isBusy = (song) => song.status === 'working' || song.tracks.some((t) => t.status === 'working');

export default function MusicStudio() {
  const [songs, setSongs] = useState([]);
  const [status, setStatus] = useState('loading');
  const [editing, setEditing] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/api/music/songs');
      setSongs(data.songs);
      setStatus('ready');
    } catch {
      setStatus((old) => (old === 'loading' ? 'error' : old));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // While something is being made, look again a few seconds after each answer.
  const busy = songs.some(isBusy);
  useEffect(() => {
    if (!busy) return undefined;
    const timer = setTimeout(load, 5000);
    return () => clearTimeout(timer);
  }, [busy, songs, load]);

  const replace = (song) => setSongs((old) => old.map((s) => (s._id === song._id ? song : s)));

  async function remove(song) {
    try {
      await api.delete(`/api/music/songs/${song._id}`);
      setSongs((old) => old.filter((s) => s._id !== song._id));
      if (editing === song._id) setEditing('');
    } catch (error) {
      toast.error(error.response?.data?.msg ?? "Couldn't delete the song");
    }
  }

  const open = songs.find((song) => song._id === editing);

  return (
    <Page className="max-w-5xl">
      <PageHeader title="Music studio" description="Write lyrics, pick the sound, then mix the tracks." backTo="/admin" backLabel="Admin" />
      <div className="grid gap-10">
        {open ? (
          <StemEditor key={open._id} song={open} onSong={replace} onClose={() => setEditing('')} />
        ) : (
          <SongForm onCreated={(song) => setSongs((old) => [song, ...old])} />
        )}
        <section className="grid gap-4">
          <h2 className="text-2xl font-semibold">Your songs</h2>
          {status === 'loading' && <p className="text-muted-foreground">Loading…</p>}
          {status === 'error' && (
            <p className="flex items-center gap-3 text-muted-foreground">
              Couldn&apos;t load your songs. <Button variant="outline" size="sm" onClick={load}>Try again</Button>
            </p>
          )}
          {status === 'ready' && !songs.length && <p className="text-muted-foreground">No songs yet.</p>}
          {songs.map((song) => (
            <SongCard key={song._id} song={song} onDelete={() => remove(song)}
              onEdit={() => {
                setEditing(song._id);
                window.scrollTo({ top: 0 });
              }} />
          ))}
        </section>
      </div>
    </Page>
  );
}
