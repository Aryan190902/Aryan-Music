import { useParams } from 'react-router-dom';

import LessonViewer from './LessonViewer';

export default function ViewLesson() {
  const { id } = useParams();
  return <LessonViewer path={`/api/lesson/${id}`} backTo="/lessons" />;
}
