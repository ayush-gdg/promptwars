'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, UserPlus } from 'lucide-react';
import {
  api,
  getSession,
  restoreMemberships,
  saveTrip,
  setAccount,
  setLastName,
  setMemberId,
  setToken,
  type Account,
  type Membership,
} from '@/lib/client';
import type { TripSnapshot } from '@/lib/types';
import { Button, Field, ToastProvider, useToast } from '@/components/ui';

function JoinInner() {
  const params = useParams<{ code: string }>();
  const code = String(params.code ?? '').toUpperCase();
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState('');
  const [confirmedName, setConfirmedName] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getSession()) {
      router.replace(`/signup?next=${encodeURIComponent(`/join/${code}`)}`);
      return;
    }
    api<{ account: Account; memberships: Membership[] }>('/api/accounts/me')
      .then((me) => {
        setAccount(me.account);
        setLastName(me.account.name);
        restoreMemberships(me.memberships);
        const existing = me.memberships.find(
          (membership) => membership.code === code,
        );
        if (existing) {
          // Re-joining with the code also brings a removed trip back onto the
          // dashboard (saveTrip clears the hidden flag).
          saveTrip({
            id: existing.tripId,
            code: existing.code,
            name: existing.name,
            memberId: existing.memberId,
          });
          router.replace(`/trips/${code}`);
          return;
        }
        setName(me.account.name);
        setConfirmedName(me.account.name);
        setReady(true);
      })
      .catch(() => {
        router.replace(`/signup?next=${encodeURIComponent(`/join/${code}`)}`);
      });
  }, [code, router]);

  const join = async () => {
    const finalName = name.trim();
    if (!finalName) return toast('Enter your name', 'error');
    setBusy(true);
    try {
      const lookup = await api<{ id: string }>(`/api/trips/lookup/${code}`);
      const result = await api<{ token: string; member: { id: string } }>(
        `/api/trips/${lookup.id}/members`,
        { method: 'POST', body: JSON.stringify({ name: finalName }) },
      );
      setToken(lookup.id, result.token);
      setMemberId(lookup.id, result.member.id);
      setLastName(finalName);
      const snapshot = await api<TripSnapshot>(
        `/api/trips/${lookup.id}`,
        {},
        lookup.id,
      );
      saveTrip({
        id: lookup.id,
        code,
        name: snapshot.trip.name,
        memberId: result.member.id,
      });
      router.push(`/trips/${code}`);
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!ready) {
    return (
      <main className="mx-auto max-w-xl space-y-4 px-5 py-12 sm:py-16">
        <div className="skeleton" style={{ height: 32, width: '30%' }} />
        <div className="skeleton" style={{ height: 180 }} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-5 py-12 sm:py-16">
      <Link href="/" className="tag mb-8 inline-flex">
        <ArrowLeft size={14} /> Dashboard
      </Link>
      <div className="stamp">INVITATION · {code}</div>
      <h1 className="display mt-4 mb-3 text-5xl leading-[1.08] sm:text-6xl">
        Join the trip
      </h1>
      <p className="text-muted mb-8 text-pretty">
        Confirm the name you&apos;ll use in this trip. Your join date is
        recorded automatically.
      </p>

      <div className="m3-card mb-6 !min-h-0">
        <UserPlus size={24} strokeWidth={1.75} />
        <h2 className="m3-title-large mt-3 mb-1">
          {confirmedName ? `Joining as ${confirmedName}` : 'Who is joining?'}
        </h2>
        <p className="text-muted mb-5 text-sm">
          {confirmedName
            ? 'You can change it before joining.'
            : 'Enter a name to join the shared itinerary and expenses.'}
        </p>
        <Field
          label="Your name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Neha"
        />
      </div>

      <div className="flex flex-wrap gap-3">
        <Button onClick={join} disabled={busy}>
          {busy ? 'Joining…' : 'Confirm and join'}
        </Button>
        <Link href="/" className="btn btn-outline">
          Cancel
        </Link>
      </div>
    </main>
  );
}

export default function JoinPage() {
  return (
    <ToastProvider>
      <JoinInner />
    </ToastProvider>
  );
}
