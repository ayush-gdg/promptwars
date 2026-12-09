'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { api, getMemberId, useTrip } from '@/lib/client';
import { BalancesTab } from '@/components/BalancesTab';
import { ExpensesTab } from '@/components/ExpensesTab';
import { MembersPanel } from '@/components/MembersPanel';
import { RouteTab } from '@/components/RouteTab';
const SettleTab = dynamic(
  () => import('@/components/SettleTab').then((module) => module.SettleTab),
  { loading: () => <div className="skeleton !h-40" /> },
);
import { TripHeader } from '@/components/TripHeader';
import { TripNav, type TripTab } from '@/components/TripNav';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Skeleton,
  ToastProvider,
  useToast,
} from '@/components/ui';

function TripInner() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = String(params.code ?? '').toUpperCase();
  const toast = useToast();
  const [tripId, setTripId] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [currentMemberId, setCurrentMemberId] = useState<string | null>(null);
  const [active, setActive] = useState<TripTab>('route');
  const [membersOpen, setMembersOpen] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    api<{ id: string }>(`/api/trips/lookup/${code}`)
      .then((result) => setTripId(result.id))
      .catch((error: Error) => setLookupError(error.message));
  }, [code]);

  useEffect(() => {
    if (tripId) setCurrentMemberId(getMemberId(tripId));
  }, [tripId]);

  const { data, error, isLoading, mutate } = useTrip(tripId);
  const refresh = useCallback(() => {
    void mutate();
  }, [mutate]);

  if (lookupError || error) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-20">
        <EmptyState title="Trip not available">
          {lookupError ??
            error?.message ??
            'Check the invite link and try again.'}
          <div className="mt-5">
            <Link href="/">
              <Button variant="outline">Back to TripSplit</Button>
            </Link>
          </div>
        </EmptyState>
      </main>
    );
  }

  if (!tripId || !data || (isLoading && !data)) {
    return (
      <main className="mx-auto max-w-5xl space-y-6 px-5 py-12">
        <Skeleton height={44} width="40%" />
        <Skeleton height={64} width="70%" />
        <Skeleton height={220} />
      </main>
    );
  }

  const { trip, members, stops, expenses } = data;
  const me = members.find((m) => m.id === currentMemberId);
  if (!me) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-20">
        <EmptyState title="You are not in this trip yet">
          Join with the invite link to view the itinerary and expenses.
          <div className="mt-5">
            <Link href={`/join/${code}`}>
              <Button>Join trip</Button>
            </Link>
          </div>
        </EmptyState>
      </main>
    );
  }

  const closeTrip = async () => {
    setClosing(true);
    try {
      await api(
        `/api/trips/${trip.id}`,
        { method: 'PATCH', body: JSON.stringify({ status: 'closed' }) },
        trip.id,
      );
      toast('Trip closed — final settlement is ready');
      refresh();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setClosing(false);
    }
  };

  const copyLink = () => {
    void navigator.clipboard?.writeText(
      `${window.location.origin}/join/${trip.join_code}`,
    );
    toast('Invite link copied');
  };

  return (
    <>
      <main className="mx-auto max-w-5xl px-5 pt-8 pb-28 sm:pt-12">
        <TripHeader
          trip={trip}
          members={members}
          currentMemberId={currentMemberId}
          onCopyLink={copyLink}
          onCloseTrip={() => setClosing(true)}
          onToggleMembers={() => setMembersOpen(!membersOpen)}
          membersOpen={membersOpen}
        />

        {membersOpen && (
          <MembersPanel
            trip={trip}
            members={members}
            currentMemberId={currentMemberId}
            refresh={refresh}
          />
        )}

        <div key={active} className="view-enter space-y-12 pt-4">
          {active === 'route' && (
            <RouteTab trip={trip} stops={stops} refresh={refresh} />
          )}
          {active === 'expenses' && (
            <ExpensesTab
              trip={trip}
              expenses={expenses}
              members={members}
              currentMemberId={currentMemberId}
              refresh={refresh}
            />
          )}
          {active === 'balances' && (
            <BalancesTab
              trip={trip}
              expenses={expenses}
              members={members}
              currentMemberId={currentMemberId}
            />
          )}
          {active === 'settle' && (
            <SettleTab trip={trip} members={members} tripId={trip.id} />
          )}
        </div>
      </main>

      <TripNav
        active={active}
        onChange={setActive}
        onHome={() => router.push('/')}
      />

      <ConfirmDialog
        open={closing}
        title="Close this trip?"
        message="The settlement becomes final. You can reopen it later from the API if needed."
        confirmLabel="Close trip"
        onCancel={() => setClosing(false)}
        onConfirm={() => {
          setClosing(false);
          void closeTrip();
        }}
      />
    </>
  );
}

export default function TripPage() {
  return (
    <ToastProvider>
      <TripInner />
    </ToastProvider>
  );
}
