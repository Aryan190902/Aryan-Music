import { useState } from 'react';
import { toast } from 'sonner';

import AdminForm from '../AdminForm';
import Field from '@/components/common/Field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';

export default function AdminFeaturedVideo() {
  const [name, setName] = useState('');
  const [video, setVideo] = useState(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const data = new FormData();
    data.append('name', name);
    data.append('video', video);
    setBusy(true);
    try {
      const res = await api.post('/api/upload-featured-video', data);
      setVideoUrl(res.data.video.videoUrl);
      toast.success('The featured video is updated');
    } catch {
      toast.error("Couldn't upload the video");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminForm title="Featured video" description="A new upload replaces the video on the home page." onSubmit={handleSubmit}>
      <Field label="Students in the video">{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} required />}</Field>
      <Field label="Video" hint="MP4 works best. Up to 100 MB.">
        {(id) => <Input id={id} type="file" accept="video/*" onChange={(e) => setVideo(e.target.files[0])} required />}
      </Field>
      <Button type="submit" size="lg" disabled={busy}>
        {busy ? 'Uploading, this can take a while…' : 'Upload video'}
      </Button>
      {videoUrl && <video src={videoUrl} controls className="w-full rounded-xl bg-black" />}
    </AdminForm>
  );
}
