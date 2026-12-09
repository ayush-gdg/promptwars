'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Compass, Globe2, Trash2, UserRound } from 'lucide-react';
import {
  api,
  clearSession,
  forgetTrip,
  getDemoCache,
  hideTrip,
  getSavedTrips,
  getSession,
  restoreMemberships,
  useAccount,
  saveDemoCache,
  saveTrip,
  setAccount,
  setLastName,
  setMemberId,
  setToken,
  useCountries,
  type SavedTrip,
} from '@/lib/client';
import { formatDate } from '@/lib/format';
import type { TripSnapshot } from '@/lib/types';
import { CountrySelect } from '@/components/CountrySelect';
import { DateField } from '@/components/DateField';
import { DashboardNav } from '@/components/DashboardNav';
import { DotMatrixText } from '@/components/DotMatrixText';
import { ThemeToggle } from '@/components/ThemeToggle';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  Sheet,
  Skeleton,
  useToast,
} from '@/components/ui';

type TripCard = SavedTrip & {
  status?: string;
  origin?: string;
  destination?: string;
  tripStartDate?: string;
  tripEndDate?: string;
};

export default function HomePage() {
  const router = useRouter();
  const toast = useToast();
  const { data: countries, isLoading: countriesLoading } = useCountries();

  const [userName, setUserName] = useState('');
  const [ready, setReady] = useState(false);
  const [trips, setTrips] = useState<TripCard[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<TripCard | null>(null);

  const [tripName, setTripName] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [countryCode, setCountryCode] = useState('IN');
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);

  const selected = (countries ?? []).find((c) => c.code === countryCode);

  const dateRange = (start?: string, end?: string) => {
    if (!start && !end) return '';
    if (!start || !end) return formatDate(start || end);
    const from = new Date(start);
    const to = new Date(end);
    if (
      from.getMonth() === to.getMonth() &&
      from.getFullYear() === to.getFullYear()
    ) {
      const month = new Intl.DateTimeFormat('en-IN', {
        month: 'short',
        year: 'numeric',
      })
        .format(to)
        .toUpperCase();
      return `${from.getDate()}–${to.getDate()} ${month}`;
    }
    return `${formatDate(start)} – ${formatDate(end)}`;
  };

  const { data: me, error: accountError } = useAccount();

  useEffect(() => {
    if (!getSession()) router.replace('/signup');
  }, [router]);

  useEffect(() => {
    if (accountError) {
      clearSession();
      router.replace('/login');
      return;
    }
    if (!me) return;
    let cancelled = false;

    setAccount(me.account);
    setLastName(me.account.name);
    setUserName(me.account.name);
    // Restore this account's trips and per-trip tokens on this device.
    restoreMemberships(me.memberships);

    const allEntries = getSavedTrips();
    for (const entry of allEntries) {
      if (entry.code === 'DEMO01') forgetTrip(entry.id);
    }
    const entries = allEntries.filter((entry) => entry.code !== 'DEMO01');
    void Promise.all(
      entries.map(async (entry) => {
        try {
          const snapshot = await api<TripSnapshot>(
            `/api/trips/${entry.id}`,
            {},
            entry.id,
          );
          return {
            ...entry,
            name: snapshot.trip.name,
            status: snapshot.trip.status,
            origin: snapshot.trip.origin,
            destination: snapshot.trip.destination,
            tripStartDate: snapshot.trip.start_date,
            tripEndDate: snapshot.trip.end_date,
          } as TripCard;
        } catch {
          forgetTrip(entry.id);
          return null;
        }
      }),
    ).then((results) => {
      if (cancelled) return;
      setTrips(results.filter((item): item is TripCard => item !== null));
      setTripsLoading(false);
      setReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [me, accountError, router]);

  const create = async () => {
    setBusy(true);
    try {
      const result = await api<{
        tripId: string;
        joinCode: string;
        token: string;
        member: { id: string };
      }>('/api/trips', {
        method: 'POST',
        body: JSON.stringify({
          name: tripName,
          origin,
          destination,
          startDate,
          endDate,
          countryCode,
          creatorName: userName,
        }),
      });
      setToken(result.tripId, result.token);
      setMemberId(result.tripId, result.member.id);
      saveTrip({
        id: result.tripId,
        code: result.joinCode,
        name: tripName,
        memberId: result.member.id,
      });
      router.push(`/trips/${result.joinCode}`);
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const openDemo = async () => {
    // Repeat visits need no network call at all.
    const cached = getDemoCache();
    if (cached) {
      setToken(cached.id, 'demo-aman-token');
      router.push(`/trips/${cached.code}`);
      return;
    }
    setBusy(true);
    try {
      const result = await api<{
        tripId: string;
        joinCode: string;
        tokens: Record<string, string>;
      }>('/api/demo', { method: 'POST' });
      saveDemoCache(result.tripId, result.joinCode);
      setToken(result.tripId, result.tokens.Aman);
      const snapshot = await api<TripSnapshot>(
        `/api/trips/${result.tripId}`,
        {},
        result.tripId,
      );
      const admin = snapshot.members.find((member) => member.name === 'Aman');
      if (admin) setMemberId(result.tripId, admin.id);
      // The demo is an explore-only trip: keep its token for this browser,
      // but never add it to the dashboard's saved trip list.
      forgetTrip(result.tripId);
      router.push(`/trips/${result.joinCode}`);
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const join = () => {
    const code = joinCode.trim().toUpperCase();
    if (!code) return toast('Enter a join code', 'error');
    router.push(`/join/${code}`);
  };

  const removeTrip = async (trip: TripCard) => {
    const id = trip.id;
    if (trip.memberId) {
      try {
        await api(
          `/api/trips/${id}/members/${trip.memberId}`,
          { method: 'PATCH', body: JSON.stringify({ left: true }) },
          id,
        );
        toast('You left the trip. Rejoin with the code to restore your place.');
      } catch (error) {
        toast(
          `Removed here, but could not update membership: ${(error as Error).message}`,
          'error',
        );
      }
    }
    forgetTrip(id);
    hideTrip(id);
    setTrips((current) => current.filter((item) => item.id !== id));
  };

  if (!ready) {
    return (
      <ToastBoundary>
        <main className="mx-auto max-w-6xl space-y-4 px-5 py-8 sm:py-12">
          <Skeleton height={32} width="30%" />
          <Skeleton height={120} />
          <Skeleton height={72} />
        </main>
      </ToastBoundary>
    );
  }

  return (
    <ToastBoundary>
      <main className="mx-auto max-w-6xl px-5 py-8 sm:py-12">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <DotMatrixText text="TripSplit" size={24} />
          <div className="flex items-center gap-2">
            <span className="tag tag-active">
              <UserRound size={14} strokeWidth={1.75} /> {userName || 'Guest'}
            </span>
            <ThemeToggle />
          </div>
        </div>

        <section id="your-trips" className="pt-4">
          <div className="section-head">
            <Compass size={18} strokeWidth={1.75} />
            <h2>Your trips</h2>
            <button
              type="button"
              className="tag ml-auto"
              onClick={openDemo}
              disabled={busy}
            >
              <Compass size={13} strokeWidth={1.75} /> Demo trip
            </button>
          </div>
          {tripsLoading ? (
            <div className="space-y-3">
              <Skeleton height={72} />
              <Skeleton height={72} />
            </div>
          ) : trips.length === 0 ? (
            <EmptyState
              title="No trips yet"
              action={
                <Button onClick={() => setCreateOpen(true)}>
                  Create your first trip
                </Button>
              }
            >
              Create a trip or join with a code using the navigation pill.
            </EmptyState>
          ) : (
            <ul className="m-0 list-none space-y-3 p-0">
              {trips.map((trip) => (
                <li
                  key={trip.id}
                  className="trip-entry"
                  onMouseEnter={() => router.prefetch(`/trips/${trip.code}`)}
                  onFocus={() => router.prefetch(`/trips/${trip.code}`)}
                >
                  <span className="trip-entry-icon">
                    <Globe2 size={18} strokeWidth={1.75} />
                  </span>
                  <div className="trip-entry-main">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="trip-entry-title truncate">
                        {trip.name}
                      </span>
                      <span className="stamp num flex-none">{trip.code}</span>
                    </div>
                    <div className="stamp trip-entry-meta truncate">
                      {trip.origin || '—'} → {trip.destination || '—'}
                      {trip.tripStartDate || trip.tripEndDate
                        ? ` · ${dateRange(trip.tripStartDate, trip.tripEndDate)}`
                        : ''}
                    </div>
                  </div>
                  <div className="trip-entry-actions">
                    <span
                      className={`tag ${trip.status === 'closed' ? 'tag-signal' : 'tag-active'}`}
                    >
                      {trip.status ?? 'active'}
                    </span>
                    <Button
                      size="small"
                      onClick={() => router.push(`/trips/${trip.code}`)}
                    >
                      Open
                    </Button>
                    <button
                      type="button"
                      className="btn btn-outline btn-icon"
                      onClick={() => setPendingRemove(trip)}
                      aria-label={`Remove ${trip.name} from dashboard`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <ConfirmDialog
        open={Boolean(pendingRemove)}
        title="Remove trip from dashboard?"
        message={
          pendingRemove
            ? `You will leave “${pendingRemove.name}”. It will disappear from your trips on every device until you rejoin with the invite code.`
            : ''
        }
        confirmLabel="Remove"
        onCancel={() => setPendingRemove(null)}
        onConfirm={() => {
          if (pendingRemove) void removeTrip(pendingRemove);
          setPendingRemove(null);
        }}
      />

      <DashboardNav
        onCreate={() => setCreateOpen(true)}
        onJoin={() => setJoinOpen(true)}
        onProfile={() => router.push('/profile')}
      />

      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create a trip"
        closeButton={false}
      >
        <div className="space-y-5">
          <Field
            label="Trip name"
            value={tripName}
            onChange={(e) => setTripName(e.target.value)}
            placeholder="Rajasthan Trip"
          />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field
              label="Origin"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="Delhi"
            />
            <Field
              label="Destination"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Udaipur"
            />
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <DateField
              label="Start date"
              value={startDate}
              onChange={setStartDate}
            />
            <DateField label="End date" value={endDate} onChange={setEndDate} />
          </div>
          <div className="space-y-4">
            {countriesLoading ? (
              <Skeleton height={56} />
            ) : (
              <CountrySelect
                countries={countries ?? []}
                value={countryCode}
                onChange={setCountryCode}
              />
            )}
            {selected && (
              <div className="stamp flex items-center gap-2">
                <Globe2 size={14} strokeWidth={1.75} />
                {selected.name} · {selected.currency} · {selected.digits}{' '}
                decimal places
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className="text-sm font-medium">{userName}</div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={create}
              disabled={busy || !selected || !tripName.trim()}
            >
              {busy ? 'Creating…' : 'Create trip'}
            </Button>
          </div>
        </div>
      </Sheet>

      <Sheet
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="Join by code"
        closeButton={false}
      >
        <div className="space-y-5">
          <Field
            label="Join code"
            value={joinCode}
            autoFocus
            onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
            placeholder="DEMO01"
            className="num"
          />
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setJoinOpen(false)}>
              Cancel
            </Button>
            <Button onClick={join} disabled={!joinCode.trim()}>
              Continue
            </Button>
          </div>
        </div>
      </Sheet>
    </ToastBoundary>
  );
}

// Local wrapper so the landing page can show toasts without a global provider
// in the root layout (keeps the demo/trip pages independent).
import { ToastProvider } from '@/components/ui';
function ToastBoundary({ children }: { children: React.ReactNode }) {
  return <ToastProvider>{children}</ToastProvider>;
}
