import Page from '@/components/common/Page';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';

/** Narrow page with one form card, used by the admin screens. */
export default function AdminForm({ title, description, backTo = '/admin', backLabel = 'Admin', onSubmit, children }) {
  return (
    <Page className="max-w-2xl">
      <PageHeader title={title} description={description} backTo={backTo} backLabel={backLabel} />
      <Card>
        <CardContent>
          <form onSubmit={onSubmit} className="grid gap-5">
            {children}
          </form>
        </CardContent>
      </Card>
    </Page>
  );
}
