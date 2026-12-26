import { useCallback, useEffect, useState } from 'react';

import api from '@/lib/api';

export function useLessons(path) {
  const [lessons, setLessons] = useState([]);
  const [status, setStatus] = useState('loading');

  // Also used to refresh after a change, without flashing the loading state.
  const reload = useCallback(async () => {
    try {
      const res = await api.get(path);
      setLessons(res.data.lessons);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, [path]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { lessons, status, reload };
}
