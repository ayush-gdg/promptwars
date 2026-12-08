'use client';

import { useEffect, useState } from 'react';
import useSWR from 'swr';
import type { Analysis, TripSnapshot } from './types';

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fields?: Record<string, string> };

export type SavedTrip = {
  id: string;
  code: string;
  name: string;
  memberId?: string;
};

const NAME_KEY = 'tripsplit.lastName';
const TRIPS_KEY = 'tripsplit.trips';
const HIDDEN_KEY = 'tripsplit.hiddenTrips';
const SESSION_KEY = 'tripsplit.session';
const ACCOUNT_KEY = 'tripsplit.account';
const ACCOUNT_CACHE_KEY = 'tripsplit.accountCache';

export type Account = { id: string; username: string; name: string };
export type Membership = {
  tripId: string;
  code: string;
  name: string;
  status: string;
  memberId: string;
  token: string;
};
export type AccountPayload = { token: string; account: Account; memberships: Membership[] };

export function getSession(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(SESSION_KEY);
}

export function setSession(token: string) {
  window.localStorage.setItem(SESSION_KEY, token);
}

export function getAccount(): Account | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(ACCOUNT_KEY);
    return value ? (JSON.parse(value) as Account) : null;
  } catch {
    return null;
  }
}

export function setAccount(account: Account) {
  window.localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
}

export type AccountData = { account: Account; memberships: Membership[] };

export function getAccountCache(): AccountData | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(ACCOUNT_CACHE_KEY);
    return value ? (JSON.parse(value) as AccountData) : null;
  } catch {
    return null;
  }
}

export function setAccountCache(data: AccountData) {
  window.localStorage.setItem(ACCOUNT_CACHE_KEY, JSON.stringify(data));
}

export function saveAccountPayload(payload: AccountPayload) {
  setSession(payload.token);
  setAccount(payload.account);
  setAccountCache({ account: payload.account, memberships: payload.memberships });
  setLastName(payload.account.name);
  restoreMemberships(payload.memberships);
}

// Trips the user took off this device's dashboard. They stay on the account so
// the trip and its invite code keep working; they simply are not restored.
export function getHiddenTrips(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const value = window.localStorage.getItem(HIDDEN_KEY);
    return value ? (JSON.parse(value) as string[]) : [];
  } catch {
    return [];
  }
}

export function hideTrip(id: string) {
  const hidden = getHiddenTrips().filter((item) => item !== id);
  hidden.unshift(id);
  window.localStorage.setItem(HIDDEN_KEY, JSON.stringify(hidden.slice(0, 60)));
}

export function unhideTrip(id: string) {
  window.localStorage.setItem(
    HIDDEN_KEY,
    JSON.stringify(getHiddenTrips().filter((item) => item !== id)),
  );
}

export function restoreMemberships(memberships: Membership[]) {
  const hidden = new Set(getHiddenTrips());
  for (const membership of memberships) {
    if (hidden.has(membership.tripId)) continue;
    setToken(membership.tripId, membership.token);
    setMemberId(membership.tripId, membership.memberId);
    saveTrip({
      id: membership.tripId,
      code: membership.code,
      name: membership.name,
      memberId: membership.memberId,
    });
  }
}

export function clearSession() {
  window.localStorage.removeItem(SESSION_KEY);
  window.localStorage.removeItem(ACCOUNT_KEY);
}

export function getLastName(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(NAME_KEY) ?? '';
}

export function setLastName(name: string) {
  window.localStorage.setItem(NAME_KEY, name.trim());
}

export function getSavedTrips(): SavedTrip[] {
  if (typeof window === 'undefined') return [];
  try {
    const value = window.localStorage.getItem(TRIPS_KEY);
    return value ? (JSON.parse(value) as SavedTrip[]) : [];
  } catch {
    return [];
  }
}

export function saveTrip(trip: SavedTrip) {
  const trips = getSavedTrips().filter((item) => item.id !== trip.id);
  trips.unshift(trip);
  window.localStorage.setItem(TRIPS_KEY, JSON.stringify(trips.slice(0, 30)));
  // Creating or re-joining a trip brings it back onto the dashboard.
  unhideTrip(trip.id);
}

export function forgetTrip(id: string) {
  window.localStorage.setItem(
    TRIPS_KEY,
    JSON.stringify(getSavedTrips().filter((item) => item.id !== id)),
  );
}

const DEMO_KEY = 'tripsplit.demo';

export function getDemoCache(): { id: string; code: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(DEMO_KEY);
    return value ? (JSON.parse(value) as { id: string; code: string }) : null;
  } catch {
    return null;
  }
}

export function saveDemoCache(id: string, code: string) {
  window.localStorage.setItem(DEMO_KEY, JSON.stringify({ id, code }));
}

// Clears the local identity, sign-in session and every per-trip credential,
// but keeps the chosen theme. The next visit starts at the auth screen again.
export function clearLocalIdentity() {
  if (typeof window === 'undefined') return;
  const store = window.localStorage;
  store.removeItem(NAME_KEY);
  store.removeItem(TRIPS_KEY);
  store.removeItem(HIDDEN_KEY);
  store.removeItem(SESSION_KEY);
  store.removeItem(ACCOUNT_KEY);
  store.removeItem(ACCOUNT_CACHE_KEY);
  const keys: string[] = [];
  for (let i = 0; i < store.length; i += 1) {
    const key = store.key(i);
    if (
      key?.startsWith('tripsplit.token:') ||
      key?.startsWith('tripsplit.member:')
    ) {
      keys.push(key);
    }
  }
  for (const key of keys) store.removeItem(key);
}

export function getToken(tripId: string): string | null {
  if (typeof window === 'undefined') return null;
  return (
    window.localStorage.getItem(`tripsplit.token:${tripId}`) ??
    window.localStorage.getItem(`promptwars.token:${tripId}`) // temporary branding
  );
}

export function setToken(tripId: string, token: string) {
  window.localStorage.setItem(`tripsplit.token:${tripId}`, token);
}

export function getMemberId(tripId: string): string | null {
  if (typeof window === 'undefined') return null;
  return (
    window.localStorage.getItem(`tripsplit.member:${tripId}`) ??
    window.localStorage.getItem(`promptwars.member:${tripId}`) // temporary branding
  );
}

export function setMemberId(tripId: string, memberId: string) {
  window.localStorage.setItem(`tripsplit.member:${tripId}`, memberId);
}

export async function api<T>(path: string, options: RequestInit = {}, tripId?: string): Promise<T> {
  const token = tripId ? getToken(tripId) : null;
  const session = getSession();
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(session ? { 'X-Session-Token': session } : {}),
      ...(options.headers ?? {}),
    },
  });
  const payload = (await response.json()) as ApiResponse<T>;
  if (!payload.ok) throw Object.assign(new Error(payload.error), { fields: payload.fields });
  return payload.data;
}

export function useAccount() {
  const [session, setSessionState] = useState<string | null>(null);
  useEffect(() => {
    setSessionState(getSession());
  }, []);

  return useSWR<AccountData, Error, [string, string] | null>(
    session ? ['account', session] : null,
    () => api<AccountData>('/api/accounts/me'),
    {
      fallbackData: getAccountCache() ?? undefined,
      revalidateIfStale: false,
      revalidateOnFocus: false,
      dedupingInterval: 300_000,
    },
  );
}

export function useTrip(tripId: string | null) {
  return useSWR<TripSnapshot, Error, [string, string] | null>(
    tripId ? ['trip', tripId] : null,
    ([, id]) => api<TripSnapshot>(`/api/trips/${id}`, {}, id),
    { refreshInterval: 5000, revalidateIfStale: false, dedupingInterval: 60_000 },
  );
}

type AnalysisPayload = Analysis & {
  paidVsConsumed: Array<{ memberId: string; paidMinor: number; consumedMinor: number }>;
};

export function useAnalysis(tripId: string | null) {
  return useSWR<AnalysisPayload, Error, [string, string] | null>(
    tripId ? ['analysis', tripId] : null,
    ([, id]) => api<AnalysisPayload>(`/api/trips/${id}/analysis`, {}, id),
    { refreshInterval: 8000, revalidateIfStale: false, dedupingInterval: 60_000 },
  );
}

export function useCountries() {
  return useSWR<Array<{ code: string; name: string; currency: string; digits: number }>>(
    '/api/countries',
    () => api('/api/countries'),
    { revalidateOnFocus: false },
  );
}

// Bonus layer: Realtime pushes instantly; polling remains the baseline.
export function useRealtimeBridge(tripId: string | null, refresh: () => void) {
  useEffect(() => {
    if (!tripId) return;
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    // Load Supabase only on trip pages that actually use Realtime.
    void import('./supabase/client').then(({ realtime }) => {
      const client = realtime;
      if (cancelled || !client) return;
      const channel = client
        .channel(`trip-${tripId}`)
        .on('postgres_changes', { event: '*', schema: 'public' }, () => refresh())
        .subscribe();
      cleanup = () => {
        void client.removeChannel(channel);
      };
    });
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [tripId, refresh]);
}
