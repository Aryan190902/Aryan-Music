import { Link } from 'react-router-dom';

import LessonList from './LessonList';
import { useLessons } from './useLessons';
import Page from '@/components/common/Page';
import PageHeader from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';

export default function Lesson() {
  const { lessons, status } = useLessons('/api/lessons');

  return (
    <Page className="max-w-3xl">
      <PageHeader title="Lessons" description="Tabs and chord sheets for your practice." />
      <LessonList
        lessons={lessons}
        status={status}
        renderActions={(lesson) => (
          <Button asChild size="sm">
            <Link to={`/lessons/${lesson.public_id}`}>View</Link>
          </Button>
        )}
      />
    </Page>
  );
}
