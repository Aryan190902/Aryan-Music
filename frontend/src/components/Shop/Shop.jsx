import { useEffect, useState } from 'react';
import { ShoppingBag, SlidersHorizontal, Store } from 'lucide-react';

import { useCart } from '@/components/Cart/CartContext';
import EmptyState from '@/components/common/EmptyState';
import Field from '@/components/common/Field';
import Page from '@/components/common/Page';
import PageHeader from '@/components/common/PageHeader';
import SelectField from '@/components/common/SelectField';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import api from '@/lib/api';
import { formatPrice } from '@/lib/format';

const NO_FILTERS = { min: '', max: '', tag: 'all', condition: 'all' };

function Filters({ filters, setFilters }) {
  const set = (key) => (value) => setFilters({ ...filters, [key]: value });
  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Min price">
          {(id) => <Input id={id} type="number" min="0" placeholder="₹0" value={filters.min} onChange={(e) => set('min')(e.target.value)} />}
        </Field>
        <Field label="Max price">
          {(id) => <Input id={id} type="number" min="0" placeholder="Any" value={filters.max} onChange={(e) => set('max')(e.target.value)} />}
        </Field>
      </div>
      <SelectField
        label="Instrument"
        value={filters.tag}
        onChange={set('tag')}
        options={[['all', 'All'], ['Guitar', 'Guitar'], ['Piano', 'Piano'], ['Drums', 'Drums'], ['Accessories', 'Accessories']]}
      />
      <SelectField
        label="Condition"
        value={filters.condition}
        onChange={set('condition')}
        options={[['all', 'All'], ['New', 'New'], ['Old', 'Used']]}
      />
      <Button variant="outline" onClick={() => setFilters(NO_FILTERS)}>
        Clear filters
      </Button>
    </div>
  );
}

export default function Shop() {
  const { addToCart } = useCart();
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('loading');
  const [filters, setFilters] = useState(NO_FILTERS);

  useEffect(() => {
    api
      .get('/api/shop-items')
      .then((res) => {
        setItems(res.data);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, []);

  const visible = items.filter(
    (item) =>
      (filters.min === '' || item.Price >= Number(filters.min)) &&
      (filters.max === '' || item.Price <= Number(filters.max)) &&
      (filters.tag === 'all' || item.tag === filters.tag) &&
      (filters.condition === 'all' || item.condition === filters.condition)
  );

  return (
    <Page>
      <PageHeader title="Shop" description="Instruments and accessories from the academy.">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" className="lg:hidden">
              <SlidersHorizontal /> Filters
            </Button>
          </SheetTrigger>
          <SheetContent title="Filters">
            <Filters filters={filters} setFilters={setFilters} />
          </SheetContent>
        </Sheet>
      </PageHeader>

      <div className="grid items-start gap-8 lg:grid-cols-[17rem_1fr]">
        <Card className="sticky top-24 hidden p-5 lg:block">
          <Filters filters={filters} setFilters={setFilters} />
        </Card>

        {status === 'loading' ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="aspect-[3/4]" />
            ))}
          </div>
        ) : status === 'error' ? (
          <EmptyState icon={Store} title="The shop didn't load" description="Please refresh the page in a moment." />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={Store}
            title={items.length ? 'Nothing matches these filters' : 'The shop is empty for now'}
            description={items.length ? 'Try a wider price range or another instrument.' : 'Check back soon.'}
          >
            {items.length > 0 && <Button onClick={() => setFilters(NO_FILTERS)}>Clear filters</Button>}
          </EmptyState>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3">
            {visible.map((item) => (
              <li key={item._id}>
                <Card className="flex h-full flex-col overflow-hidden">
                  <div className="relative aspect-square bg-muted">
                    <img src={item.img} alt={item.name} loading="lazy" className="size-full object-cover" />
                    <Badge variant="secondary" className="absolute top-3 left-3 bg-card/95">
                      {item.condition === 'Old' ? 'Used' : item.condition}
                    </Badge>
                  </div>
                  <div className="flex flex-1 flex-col p-3 sm:p-4">
                    <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{item.tag}</p>
                    <h2 className="mt-1 leading-snug font-semibold sm:text-lg">{item.name}</h2>
                    <p className="mt-1 mb-4 text-lg font-bold text-primary">{formatPrice(item.Price)}</p>
                    <Button size="sm" className="mt-auto w-full" onClick={() => addToCart(item)}>
                      <ShoppingBag /> Add to cart
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Page>
  );
}
