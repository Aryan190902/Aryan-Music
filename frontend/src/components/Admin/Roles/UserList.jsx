import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import Page from '@/components/common/Page';
import PageHeader from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import api from '@/lib/api';

const ROLE_STYLE = { Admin: 'default', Student: 'success', Guest: 'secondary' };

export default function UserList() {
  const [users, setUsers] = useState([]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    api
      .get('/api/admin/users')
      .then((res) => {
        setUsers(res.data);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, []);

  return (
    <Page className="max-w-3xl">
      <PageHeader title="Roles" description="Students can open lessons. Admins can manage the site." backTo="/admin" backLabel="Admin" />
      {status === 'loading' ? (
        <Skeleton className="h-64" />
      ) : status === 'error' ? (
        <p className="text-destructive">The user list didn't load. Please refresh the page.</p>
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user._id}>
                  <TableCell>
                    <span className="block font-semibold">{user.name}</span>
                    <span className="text-xs text-muted-foreground">{user.username}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={ROLE_STYLE[user.role]}>{user.role}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button asChild variant="outline" size="sm">
                      <Link to={`/admin/update-role/${user._id}`} aria-label={`Change role of ${user.name}`}>
                        Change
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </Page>
  );
}
