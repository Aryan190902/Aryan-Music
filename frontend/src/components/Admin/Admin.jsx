import { ChevronRight, Clapperboard, FileMusic, Megaphone, Music, Store, Users } from 'lucide-react';
import { Link } from 'react-router-dom';

import Page from '@/components/common/Page';
import PageHeader from '@/components/common/PageHeader';

const SECTIONS = [
  ['/admin/shop', 'Shop', 'Add an item to the shop', Store],
  ['/admin/update', 'Updates', 'Post a notice', Megaphone],
  ['/admin/featured-video', 'Featured video', "Change this week's video", Clapperboard],
  ['/admin/update-role', 'Roles', 'Enrol students and admins', Users],
  ['/admin/lessons', 'Lessons', 'Upload, show or delete lessons', FileMusic],
  ['/admin/music', 'Music studio', 'Make songs and mix their tracks', Music],
];

export default function Admin() {
  return (
    <Page className="max-w-4xl">
      <PageHeader title="Admin" description="Manage the academy website." />
      <ul className="grid gap-4 sm:grid-cols-2">
        {SECTIONS.map(([to, title, description, Icon]) => (
          <li key={to}>
            <Link to={to} className="group flex h-full items-center gap-4 rounded-2xl border bg-card p-5 shadow-sm transition-colors hover:border-primary/50">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-6" />
              </span>
              <span className="flex-1">
                <span className="block font-display text-lg font-semibold">{title}</span>
                <span className="text-sm text-muted-foreground">{description}</span>
              </span>
              <ChevronRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}
