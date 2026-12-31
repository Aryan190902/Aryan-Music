import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Music } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';

import EmptyState from '@/components/common/EmptyState';
import Page from '@/components/common/Page';
import PageHeader from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import api from '@/lib/api';

import SongCard from './SongCard';
import Editor from './editor/Editor';
import ModeSwitch from './ModeSwitch';
import SongForm from './SongForm';
import VocalForm from './VocalForm';

const isBusy = (song) => song.status === 'working' || song.tracks.some((t) => t.status === 'working');

export default function MusicStudio() {
  const [songs, setSongs] = useState([]);
  const [mode, setMode] = useState('lyrics');
  const [status, setStatus] = useState('loading');
  // The open song is part of the address, so the browser's Back button closes the editor.
  const [params, setParams] = useSearchParams();
  const editing = params.get('song');
  const list = useRef(null);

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

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [editing]);

  const replace = (song) => setSongs((old) => old.map((s) => (s._id === song._id ? song : s)));

  function created(song) {
    setSongs((old) => [song, ...old]);
    // The new song is below the form; bring it into view.
    requestAnimationFrame(() => list.current?.scrollIntoView({ behavior: 'smooth' }));
  }

  // A vocal goes straight to the editor, where its instruments arrive one by one.
  function vocalAdded(song) {
    setSongs((old) => [song, ...old]);
    setParams({ song: song._id });
  }

  async function remove(song) {
    try {
      await api.delete(`/api/music/songs/${song._id}`);
      setSongs((old) => old.filter((s) => s._id !== song._id));
    } catch (error) {
      toast.error(error.response?.data?.msg ?? "Couldn't delete the song");
    }
  }

  const open = songs.find((song) => song._id === editing && song.status === 'done');

  return (
    <Page className={open ? 'max-w-[96rem] py-5 sm:py-6' : 'max-w-3xl'}>
      {open ? (
        <>
          {/* A small header leaves the screen to the editor. */}
          <header className="mb-4">
            <Link to="/admin/music" className="mb-1 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-primary">
              <ArrowLeft className="size-4" />
              All songs
            </Link>
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h1 className="text-2xl font-semibold tracking-tight">{open.title}</h1>
              <p className="text-sm text-muted-foreground">{open.caption}</p>
            </div>
          </header>
          <Editor key={open._id} song={open} onSong={replace} />
        </>
      ) : (
        <PageHeader title="Music studio" description="Start from lyrics or your own voice, then mix the tracks." backTo="/admin" backLabel="Admin" />
      )}
      {/* Kept while the editor is open, so what was typed isn't lost. */}
      <div hidden={Boolean(open)}>
        <div hidden={mode !== 'lyrics'}>
          <SongForm header={<ModeSwitch mode={mode} onMode={setMode} />} onCreated={created} />
        </div>
        <div hidden={mode !== 'vocal'}>
          <VocalForm header={<ModeSwitch mode={mode} onMode={setMode} />} onCreated={vocalAdded} />
        </div>
      </div>
      {!open && (
        <section ref={list} className="mt-10 scroll-mt-24">
          <h2 className="mb-4 text-2xl font-semibold">Your songs</h2>
          {status === 'loading' ? (
            <div className="grid gap-3">
              {[1, 2].map((n) => <Skeleton key={n} className="h-24" />)}
            </div>
          ) : status === 'error' ? (
            <EmptyState icon={Music} title="Your songs didn't load" description="Check your connection and try again.">
              <Button variant="outline" onClick={load}>Try again</Button>
            </EmptyState>
          ) : songs.length === 0 ? (
            <EmptyState icon={Music} title="No songs yet" description="Fill in the form above to make your first one." />
          ) : (
            <ul className="grid gap-3">
              {songs.map((song) => (
                <SongCard key={song._id} song={song} onDelete={() => remove(song)} onEdit={() => setParams({ song: song._id })} />
              ))}
            </ul>
          )}
        </section>
      )}
    </Page>
  );
}
