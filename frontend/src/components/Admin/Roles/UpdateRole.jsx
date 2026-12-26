import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';

import AdminForm from '../AdminForm';
import SelectField from '@/components/common/SelectField';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';

export default function UpdateRole() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [person, setPerson] = useState(null);
  const [role, setRole] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get(`/api/admin/user/${id}`)
      .then((res) => {
        setPerson(res.data);
        setRole(res.data.role);
      })
      .catch(() => toast.error("Couldn't load this user"));
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.put(`/api/admin/update-role/${id}`, { role });
      toast.success(`${person.name} is now ${role === 'Admin' ? 'an' : 'a'} ${role.toLowerCase()}`);
      navigate('/admin/update-role');
    } catch {
      toast.error("Couldn't change the role");
      setBusy(false);
    }
  };

  return (
    <AdminForm
      title="Change role"
      description={person ? `${person.name} (${person.username})` : 'Loading…'}
      backTo="/admin/update-role"
      backLabel="All users"
      onSubmit={handleSubmit}
    >
      {person && (
        <SelectField label="Role" value={role} onChange={setRole} options={[['Guest', 'Guest'], ['Student', 'Student'], ['Admin', 'Admin']]} />
      )}
      <Button type="submit" size="lg" disabled={busy || !person || role === person.role}>
        {busy ? 'Saving…' : 'Save role'}
      </Button>
    </AdminForm>
  );
}
