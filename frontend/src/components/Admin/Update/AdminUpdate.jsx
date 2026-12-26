import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import AdminForm from '../AdminForm';
import { useAuth } from '@/components/Auth/AuthContext';
import Field from '@/components/common/Field';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import api from '@/lib/api';

export default function AdminUpdate() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [mssg, setMssg] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!mssg.trim()) return;
    setBusy(true);
    try {
      await api.put('/api/admin/update-post', { username: user.username, mssg: mssg.trim() });
      toast.success('Notice posted');
      navigate('/admin');
    } catch {
      toast.error("Couldn't post the notice");
      setBusy(false);
    }
  };

  return (
    <AdminForm title="New notice" description="Logged-in members see it on the notice board." onSubmit={handleSubmit}>
      <Field label="Message">{(id) => <Textarea id={id} value={mssg} onChange={(e) => setMssg(e.target.value)} required />}</Field>
      <Button type="submit" size="lg" disabled={busy || !mssg.trim()}>
        {busy ? 'Posting…' : 'Post notice'}
      </Button>
    </AdminForm>
  );
}
