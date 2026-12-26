import { useEffect, useState } from 'react';
import { FileMusic } from 'lucide-react';

import EmptyState from '@/components/common/EmptyState';
import Page from '@/components/common/Page';
import PageHeader from '@/components/common/PageHeader';
import { Skeleton } from '@/components/ui/skeleton';
import api from '@/lib/api';

export default function LessonViewer({ path, backTo }) {
  const [lesson, setLesson] = useState(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    setStatus('loading');
    api
      .get(path)
      .then((res) => {
        setLesson(res.data.lesson);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, [path]);

  return (
    <Page className="max-w-4xl">
      <PageHeader
        title={lesson?.name ?? 'Lesson'}
        description={lesson && `${lesson.instrument} · ${lesson.tag}`}
        backTo={backTo}
        backLabel="All lessons"
      />
      {status === 'loading' ? (
        <Skeleton className="h-[70vh]" />
      ) : status === 'error' ? (
        <EmptyState icon={FileMusic} title="This lesson didn't load" description="It may have been removed or hidden." />
      ) : (
        <iframe
          src={`${lesson.lesson_url}#toolbar=0`}
          title={lesson.name}
          className="h-[75vh] w-full rounded-2xl border bg-card shadow-sm"
        />
      )}
    </Page>
  );
}
