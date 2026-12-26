import { LockKeyhole } from 'lucide-react';
import { Link } from 'react-router-dom';

import EmptyState from './EmptyState';
import Page from './Page';
import { useAuth } from '@/components/Auth/AuthContext';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

/** Shows the page only to logged-in users, optionally only to the given roles. */
export default function RequireAuth({ roles, deniedMessage, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <Page>
        <Skeleton className="mb-6 h-10 w-56" />
        <Skeleton className="h-64 w-full" />
      </Page>
    );
  }

  if (!user) {
    return (
      <Page className="max-w-xl">
        <EmptyState icon={LockKeyhole} title="Please log in to continue" description="This page is for members of the academy.">
          <Button asChild>
            <Link to="/login">Log in</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/signup">Sign up</Link>
          </Button>
        </EmptyState>
      </Page>
    );
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <Page className="max-w-xl">
        <EmptyState icon={LockKeyhole} title="You don't have access to this page" description={deniedMessage}>
          <Button asChild>
            <Link to="/">Go to the home page</Link>
          </Button>
        </EmptyState>
      </Page>
    );
  }

  return children;
}
