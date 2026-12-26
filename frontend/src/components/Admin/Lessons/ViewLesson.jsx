import { useParams } from 'react-router-dom';

import LessonViewer from '@/components/Lesson/LessonViewer';

export default function ViewLesson() {
  const { id } = useParams();
  return <LessonViewer path={`/api/admin/lesson/${id}`} backTo="/admin/lessons" />;
}
