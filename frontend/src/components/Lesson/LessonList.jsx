import { useState } from 'react';
import { FileMusic, Search } from 'lucide-react';

import EmptyState from '@/components/common/EmptyState';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

/** Searchable list of lessons, shared by the student and admin pages. */
export default function LessonList({ lessons, status, renderActions, renderMeta }) {
  const [search, setSearch] = useState('');
  const matches = lessons.filter((lesson) => lesson.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <>
      <div className="relative mb-5 max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Search by song name"
          placeholder="Search by song name"
          className="pl-10"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {status === 'loading' ? (
        <div className="grid gap-3">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-20" />
          ))}
        </div>
      ) : status === 'error' ? (
        <EmptyState icon={FileMusic} title="The lessons didn't load" description="Please refresh the page in a moment." />
      ) : matches.length === 0 ? (
        <EmptyState icon={FileMusic} title="No lessons found" description={search ? 'Try another song name.' : 'Check back soon.'} />
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {matches.map((lesson) => (
            <li key={lesson.public_id} className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-4 shadow-sm">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <FileMusic className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg leading-snug font-semibold break-words">{lesson.name}</h2>
                <p className="text-sm text-muted-foreground">
                  {lesson.instrument} · {lesson.tag}
                </p>
                {renderMeta?.(lesson)}
              </div>
              {renderActions(lesson)}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
