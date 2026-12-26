import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { useAuth } from './AuthContext';
import AuthLayout from './AuthLayout';
import Field from '@/components/common/Field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [busy, setBusy] = useState(false);
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await login(form.username, form.password);
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.msg ?? "Couldn't log in. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" description="Log in to see your lessons and notices.">
      <form onSubmit={onSubmit} className="grid gap-5">
        <Field label="Username">
          {(id) => <Input id={id} name="username" autoComplete="username" value={form.username} onChange={onChange} required />}
        </Field>
        <Field label="Password">
          {(id) => <Input id={id} type="password" name="password" autoComplete="current-password" value={form.password} onChange={onChange} required />}
        </Field>
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          New here?{' '}
          <Link to="/signup" className="font-semibold text-primary hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
