'use client';

import { useAuth } from '@mitdrone/auth';
import { api, getErrorMessage, useSubmitBusinessQuote } from '@mitdrone/sdk';
import {
  Button,
  Calendar,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Label,
  toast,
} from '@mitdrone/ui';
import { formatMoney } from '@mitdrone/utils';
import { differenceInCalendarDays, format } from 'date-fns';
import { useState } from 'react';
import { z } from 'zod';

import { Price } from './price';

import type { Product } from '@mitdrone/types';
import type { DateRange } from 'react-day-picker';

import { rentalQuote } from '@/lib/rental';

export function RentalAvailability({ offerId }: { offerId: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  return (
    <form
      className="space-y-3"
      onChange={() => setMessage('')}
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const start = new Date(String(data.get('start')));
        const end = new Date(String(data.get('end')));
        if (!(start.getTime() > Date.now() && end > start)) {
          setMessage('Choose a future start and a later end time.');
          return;
        }
        setBusy(true);
        setMessage('');
        try {
          const result = await api.backend.catalog.availability(offerId, {
            startsAt: start.toISOString(),
            endsAt: end.toISOString(),
          });
          const availability = z.object({ canHold: z.boolean() }).safeParse(result);
          if (!availability.success) {
            setMessage('Could not confirm availability. Please try again.');
            return;
          }
          setMessage(
            availability.data.canHold
              ? 'Available for these dates. No equipment has been reserved.'
              : 'Unavailable for these dates.',
          );
        } catch (error) {
          setMessage(getErrorMessage(error));
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="text-sm">Choose dates in your local time.</p>
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        <Label>
          Start time
          <Input name="start" type="datetime-local" required />
        </Label>
        <Label>
          End time
          <Input name="end" type="datetime-local" required />
        </Label>
      </fieldset>
      <Button type="submit" loading={busy}>
        Check availability
      </Button>
      <p role="status">{message}</p>
    </form>
  );
}

export function RentalRequest({ product }: { product: Product }) {
  if (!product.rental) {
    return product.priceOnRequest ? (
      <p>Price on request</p>
    ) : (
      <div className="space-y-4">
        <Price
          price={product.price}
          suffix={product.rentalUnit ? `/ ${product.rentalUnit}` : undefined}
        />
        <RentalAvailability key={product.id} offerId={product.id} />
      </div>
    );
  }
  return <DemoRentalRequest product={product} />;
}

function DemoRentalRequest({ product }: { product: Product }) {
  const { user } = useAuth();
  const rental = product.rental;
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState<DateRange | undefined>();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const submit = useSubmitBusinessQuote();
  if (!rental) return null;

  const days = range?.from && range.to ? differenceInCalendarDays(range.to, range.from) + 1 : 0;
  const quote = days > 0 ? rentalQuote(rental, days) : null;
  const contactName = user?.name ?? name;
  const contactEmail = user?.email ?? email;
  const ready = Boolean(quote && contactName.length >= 2 && /\S+@\S+\.\S+/.test(contactEmail));

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-3 gap-3 text-sm">
        {[
          ['Daily', rental.daily],
          ['Weekly', rental.weekly],
          ['Monthly', rental.monthly],
        ].map(([label, price]) =>
          price ? (
            <div key={String(label)} className="rounded-lg border p-3">
              <dt className="text-muted-foreground">{String(label)}</dt>
              <dd className="font-semibold">
                <Price price={typeof price === 'object' ? price : rental.daily} />
              </dd>
            </div>
          ) : null,
        )}
      </dl>
      <p className="text-muted-foreground text-sm">
        Refundable deposit: <strong>{formatMoney(rental.deposit)}</strong>. Minimum {rental.minDays}{' '}
        day{rental.minDays > 1 ? 's' : ''}.
      </p>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button size="lg">Request to rent</Button>
        </DialogTrigger>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Rent {product.title.replace(/^Rental: /, '')}</DialogTitle>
            <DialogDescription>
              Pick your dates. The seller will confirm availability.
            </DialogDescription>
          </DialogHeader>
          <Calendar
            mode="range"
            selected={range}
            onSelect={setRange}
            disabled={{ before: new Date() }}
            numberOfMonths={1}
            className="mx-auto"
          />
          {quote && range?.from && range.to ? (
            <p className="bg-accent rounded-lg px-3 py-2 text-sm" role="status">
              {format(range.from, 'd MMM')} to {format(range.to, 'd MMM yyyy')} · {quote.breakdown}{' '}
              · <strong>{formatMoney(quote.total)}</strong> + deposit
            </p>
          ) : null}
          {!user ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="rent-name">Your name</Label>
                <Input
                  id="rent-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rent-email">Email</Label>
                <Input
                  id="rent-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button
              disabled={!ready}
              loading={submit.isPending}
              onClick={() =>
                submit.mutate(
                  {
                    name: contactName,
                    email: contactEmail,
                    topic: 'rental',
                    message: `Rental request for ${product.title}: ${days} days (${quote?.breakdown ?? ''}).`,
                  },
                  {
                    onSuccess: () => {
                      toast.success('Rental request sent', {
                        description: 'The seller will reply by email.',
                      });
                      setOpen(false);
                    },
                    onError: (error) => toast.error(getErrorMessage(error)),
                  },
                )
              }
            >
              Send request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
