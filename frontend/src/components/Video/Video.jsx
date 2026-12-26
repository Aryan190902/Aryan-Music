import { useEffect, useState } from 'react';
import { Clapperboard, Users } from 'lucide-react';

import EmptyState from '@/components/common/EmptyState';
import { Skeleton } from '@/components/ui/skeleton';
import api from '@/lib/api';

export default function Video() {
  const [video, setVideo] = useState(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    api
      .get('/api/get-featured-video')
      .then((res) => {
        setVideo(res.data);
        setStatus('ready');
      })
      // 404 means no video has been uploaded yet.
      .catch((err) => setStatus(err.response?.status === 404 ? 'ready' : 'error'));
  }, []);

  return (
    <section className="mx-auto max-w-4xl px-4 pt-16 sm:px-6 sm:pt-24">
      <div className="text-center">
        <h2 className="text-4xl font-semibold tracking-tight">This week's featured video</h2>
        <p className="mt-3 text-muted-foreground">Our students, playing.</p>
      </div>
      <div className="mt-10">
        {status === 'loading' ? (
          <Skeleton className="aspect-video w-full" />
        ) : video?.videoUrl ? (
          <figure className="overflow-hidden rounded-3xl border bg-stage shadow-lg">
            <video key={video.videoUrl} className="max-h-[70vh] w-full bg-black" controls playsInline preload="metadata" src={`${video.videoUrl}#t=0.1`} />
            <figcaption className="flex items-start gap-2 px-5 py-4 text-sm text-white/80">
              <Users className="mt-0.5 size-4 shrink-0" />
              <span>
                <span className="font-semibold text-white">Students in the video:</span> {video.name}
              </span>
            </figcaption>
          </figure>
        ) : (
          <EmptyState
            icon={Clapperboard}
            title={status === 'error' ? "The video didn't load" : 'No video yet'}
            description={status === 'error' ? 'Please refresh the page in a moment.' : 'Check back soon.'}
          />
        )}
      </div>
    </section>
  );
}
