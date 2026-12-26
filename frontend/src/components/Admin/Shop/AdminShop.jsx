import { useState } from 'react';
import { toast } from 'sonner';

import AdminForm from '../AdminForm';
import Field from '@/components/common/Field';
import SelectField from '@/components/common/SelectField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';

const EMPTY = { name: '', Price: '', tag: 'Guitar', condition: 'New', stock: '1' };

export default function AdminShop() {
  const [form, setForm] = useState(EMPTY);
  const [image, setImage] = useState(null);
  const [imageUrl, setImageUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [formKey, setFormKey] = useState(0); // remounts the file input to clear it
  const set = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => data.append(key, value));
    data.append('image', image);
    setBusy(true);
    try {
      const res = await api.post('/api/upload', data);
      setImageUrl(res.data.item.img);
      toast.success(`${form.name} is now in the shop`);
      setForm(EMPTY);
      setImage(null);
      setFormKey((key) => key + 1);
    } catch {
      toast.error("Couldn't add the item");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminForm title="Add a shop item" onSubmit={handleSubmit}>
      <Field label="Name">{(id) => <Input id={id} value={form.name} onChange={(e) => set('name')(e.target.value)} required />}</Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Price (₹)">
          {(id) => <Input id={id} type="number" min="0" value={form.Price} onChange={(e) => set('Price')(e.target.value)} required />}
        </Field>
        <Field label="Stock">
          {(id) => <Input id={id} type="number" min="0" value={form.stock} onChange={(e) => set('stock')(e.target.value)} required />}
        </Field>
        <SelectField
          label="Instrument"
          value={form.tag}
          onChange={set('tag')}
          options={[['Guitar', 'Guitar'], ['Piano', 'Piano'], ['Drums', 'Drums'], ['Accessories', 'Accessories']]}
        />
        <SelectField label="Condition" value={form.condition} onChange={set('condition')} options={[['New', 'New'], ['Old', 'Used']]} />
      </div>
      <Field label="Photo" hint="JPG or PNG">
        {(id) => <Input key={formKey} id={id} type="file" accept="image/png,image/jpeg" onChange={(e) => setImage(e.target.files[0])} required />}
      </Field>
      <Button type="submit" size="lg" disabled={busy}>
        {busy ? 'Uploading…' : 'Add to shop'}
      </Button>
      {imageUrl && <img src={imageUrl} alt="Last item added" className="mx-auto max-h-56 rounded-xl" />}
    </AdminForm>
  );
}
