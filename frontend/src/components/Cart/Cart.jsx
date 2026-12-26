import { ShoppingBag, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';

import { useCart } from './CartContext';
import EmptyState from '@/components/common/EmptyState';
import Page from '@/components/common/Page';
import PageHeader from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatPrice } from '@/lib/format';
import { SITE } from '@/lib/site';

export default function Cart() {
  const { cartData, count, total, setQuantity, removeFromCart } = useCart();

  if (cartData.length === 0) {
    return (
      <Page className="max-w-2xl">
        <EmptyState icon={ShoppingBag} title="Your cart is empty" description="Instruments and accessories you add will show up here.">
          <Button asChild>
            <Link to="/shop">Browse the shop</Link>
          </Button>
        </EmptyState>
      </Page>
    );
  }

  return (
    <Page className="max-w-5xl">
      <PageHeader title="Your cart" backTo="/shop" backLabel="Keep shopping" />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <Card>
          <ul className="divide-y">
            {cartData.map((item) => (
              <li key={item._id} className="flex gap-4 p-4 sm:p-5">
                <img src={item.img} alt={item.name} className="size-20 shrink-0 rounded-xl object-cover sm:size-24" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex flex-wrap justify-between gap-x-4">
                    <h2 className="text-lg font-semibold">{item.name}</h2>
                    <p className="font-bold">{formatPrice(item.Price * item.quantity)}</p>
                  </div>
                  <p className="text-sm text-muted-foreground">{formatPrice(item.Price)} each</p>
                  <div className="mt-auto flex items-center justify-between gap-3 pt-3">
                    <Select value={String(item.quantity)} onValueChange={(value) => setQuantity(item._id, Number(value))}>
                      <SelectTrigger className="h-9 w-24" aria-label={`Quantity of ${item.name}`}>
                        <span className="text-muted-foreground">Qty</span>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: Math.max(5, item.quantity) }, (_, index) => String(index + 1)).map((n) => (
                          <SelectItem key={n} value={n}>
                            {n}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive" onClick={() => removeFromCart(item._id)}>
                      <Trash2 /> Remove
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="lg:sticky lg:top-24">
          <CardContent>
            <h2 className="text-xl font-semibold">Summary</h2>
            <div className="mt-4 flex justify-between text-sm text-muted-foreground">
              <span>Items</span>
              <span>{count}</span>
            </div>
            <div className="mt-3 flex justify-between border-t pt-3 text-lg font-bold">
              <span>Total</span>
              <span>{formatPrice(total)}</span>
            </div>
            <Button asChild variant="outline" className="mt-5 w-full">
              <a href={SITE.whatsapp} target="_blank" rel="noopener noreferrer">
                Ask us about these
              </a>
            </Button>
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}
