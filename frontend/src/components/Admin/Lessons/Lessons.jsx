import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';

import Field from '@/components/common/Field';
import Page from '@/components/common/Page';
import PageHeader from '@/components/common/PageHeader';
import SelectField from '@/components/common/SelectField';
import LessonList from '@/components/Lesson/LessonList';
import { useLessons } from '@/components/Lesson/useLessons';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import api from '@/lib/api';

export default function Lessons() {
  const { lessons, status, reload } = useLessons('/api/admin/lessons');
  const [name, setName] = useState('');
  const [instrument, setInstrument] = useState('Guitar');
  const [tag, setTag] = useState('Tab');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [formKey, setFormKey] = useState(0); // remounts the file input to clear it

  const handleUpload = async (e) => {
    e.preventDefault();
    const data = new FormData();
    data.append('name', name);
    data.append('instrument', instrument);
    data.append('tag', tag);
    data.append('file', file);
    setBusy(true);
    try {
      await api.post('/api/admin/new-lesson', data);
      toast.success(`${name} uploaded. It stays hidden until you make it visible.`);
      setName('');
      setInstrument('Guitar');
      setTag('Tab');
      setFile(null);
      setFormKey((key) => key + 1);
      reload();
    } catch {
      toast.error("Couldn't upload the lesson");
    } finally {
      setBusy(false);
    }
  };

  const change = async (request, message) => {
    try {
      await request();
      toast.success(message);
      reload();
    } catch {
      toast.error("That didn't work. Please try again.");
    }
  };

  return (
    <Page className="max-w-3xl">
      <PageHeader title="Lessons" backTo="/admin" backLabel="Admin" />

      <Card className="mb-10">
        <CardContent>
          <h2 className="mb-5 text-xl font-semibold">Upload a new lesson</h2>
          <form onSubmit={handleUpload} className="grid gap-5 sm:grid-cols-2">
            <Field label="Song name" className="sm:col-span-2">
              {(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} required />}
            </Field>
            <SelectField label="Instrument" value={instrument} onChange={setInstrument} options={[['Guitar', 'Guitar'], ['Piano', 'Piano']]} />
            <SelectField label="Type" value={tag} onChange={setTag} options={[['Tab', 'Tab'], ['Chord', 'Chord']]} />
            <Field label="Lesson PDF" className="sm:col-span-2">
              {(id) => <Input key={formKey} id={id} type="file" accept=".pdf" onChange={(e) => setFile(e.target.files[0])} required />}
            </Field>
            <Button type="submit" size="lg" className="sm:col-span-2" disabled={busy}>
              {busy ? 'Uploading…' : 'Upload lesson'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <h2 className="mb-4 text-2xl font-semibold">All lessons</h2>
      <LessonList
        lessons={lessons}
        status={status}
        renderMeta={(lesson) => (
          <label className="mt-2 flex w-fit cursor-pointer items-center gap-2 text-sm">
            <Switch
              checked={lesson.isVisible}
              onCheckedChange={(isVisible) =>
                change(
                  () => api.put(`/api/admin/lesson/${lesson.public_id}`, { isVisible }),
                  `${lesson.name} is now ${isVisible ? 'visible to students' : 'hidden'}`
                )
              }
            />
            {lesson.isVisible ? 'Visible to students' : 'Hidden'}
          </label>
        )}
        renderActions={(lesson) => (
          <div className="flex w-full justify-end gap-2 sm:w-auto">
            <Button asChild variant="outline" size="sm">
              <Link to={`/admin/lessons/${lesson.public_id}`}>View</Link>
            </Button>
            <ConfirmDialog
              trigger={
                <Button variant="ghost" size="icon" className="size-9 text-muted-foreground hover:text-destructive" aria-label={`Delete ${lesson.name}`}>
                  <Trash2 />
                </Button>
              }
              title="Delete this lesson?"
              description={`${lesson.name} will be removed for everyone. This can't be undone.`}
              confirmLabel="Delete"
              destructive
              onConfirm={() => change(() => api.delete(`/api/admin/lesson/${lesson.public_id}`), `${lesson.name} deleted`)}
            />
          </div>
        )}
      />
    </Page>
  );
}
