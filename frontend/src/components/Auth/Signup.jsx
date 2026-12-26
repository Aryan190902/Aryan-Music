import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { useAuth } from './AuthContext';
import AuthLayout from './AuthLayout';
import Field from '@/components/common/Field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function Signup() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', mobileNo: '', username: '', password: '' });
  const [busy, setBusy] = useState(false);
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await register(form.name, form.mobileNo, form.username, form.password);
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.msg ?? "Couldn't sign up. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Create your account" description="It takes a minute.">
      <form onSubmit={onSubmit} className="grid gap-4">
        <Field label="Full name">{(id) => <Input id={id} name="name" autoComplete="name" value={form.name} onChange={onChange} required />}</Field>
        <Field label="Mobile number" hint="10 digits, without +91">
          {(id) => (
            <Input id={id} type="tel" inputMode="numeric" name="mobileNo" autoComplete="tel-national" pattern="[0-9]{10}" value={form.mobileNo} onChange={onChange} required />
          )}
        </Field>
        <Field label="Username">
          {(id) => <Input id={id} name="username" autoComplete="username" value={form.username} onChange={onChange} required />}
        </Field>
        <Field label="Password">
          {(id) => <Input id={id} type="password" name="password" autoComplete="new-password" value={form.password} onChange={onChange} required />}
        </Field>
        <Button type="submit" size="lg" className="mt-2" disabled={busy}>
          {busy ? 'Creating account…' : 'Sign up'}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
