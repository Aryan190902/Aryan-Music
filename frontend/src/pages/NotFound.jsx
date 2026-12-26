import { Music } from 'lucide-react';
import { Link } from 'react-router-dom';

import EmptyState from '@/components/common/EmptyState';
import Page from '@/components/common/Page';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <Page className="max-w-xl">
      <EmptyState icon={Music} title="Page not found" description="There is nothing at this address.">
        <Button asChild>
          <Link to="/">Go to the home page</Link>
        </Button>
      </EmptyState>
    </Page>
  );
}
