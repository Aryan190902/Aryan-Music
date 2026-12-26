import { useEffect, useState } from 'react';
import { Megaphone } from 'lucide-react';

import EmptyState from '@/components/common/EmptyState';
import Page from '@/components/common/Page';
import PageHeader from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import api from '@/lib/api';
import { formatDate } from '@/lib/format';

export default function Update() {
  const [updates, setUpdates] = useState([]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    api
      .get('/api/updates')
      .then((res) => {
        setUpdates(res.data);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, []);

  return (
    <Page className="max-w-3xl">
      <PageHeader title="Notice board" description="News about classes and events." />
      {status === 'loading' ? (
        <Skeleton className="h-40" />
      ) : status === 'error' ? (
        <EmptyState icon={Megaphone} title="The notices didn't load" description="Please refresh the page in a moment." />
      ) : updates.length === 0 ? (
        <EmptyState icon={Megaphone} title="No updates yet" description="New notices will show up here." />
      ) : (
        <ul className="grid gap-4">
          {updates.map((item, index) => (
            <li key={item._id}>
              <Card className={index === 0 ? 'border-primary/40' : undefined}>
                <CardContent>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                    {index === 0 && <Badge>Latest</Badge>}
                    <span className="font-semibold text-foreground">{item.username}</span>
                    <time dateTime={item.dated}>{formatDate(item.dated)}</time>
                  </div>
                  <p className="mt-3 leading-relaxed break-words whitespace-pre-wrap">{item.mssg}</p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
