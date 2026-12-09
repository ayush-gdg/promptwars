import { db, unwrap } from './supabase/server';
import type {
  Activity,
  Expense,
  ExpenseSplit,
  Member,
  Stop,
  Trip,
  TripSnapshot,
} from './types';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function newJoinCode(): string {
  let code = '';
  const bytes = new Uint8Array(6);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
    for (const byte of bytes) code += ALPHABET[byte % ALPHABET.length];
  } else {
    for (let i = 0; i < 6; i += 1)
      code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
}

export function newToken(): string {
  const bytes = new Uint8Array(32);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1)
      bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function findTripByCode(code: string): Promise<Trip> {
  return unwrap<Trip>(
    db()
      .from('trips')
      .select('*')
      .eq('join_code', code.toUpperCase())
      .maybeSingle(),
  );
}

export async function loadSnapshot(tripId: string): Promise<TripSnapshot> {
  const trip = await unwrap<Trip>(
    db().from('trips').select('*').eq('id', tripId).maybeSingle(),
  );

  const [
    { data: memberRows },
    { data: stopRows },
    { data: expenseRows },
    { data: activityRows },
  ] = await Promise.all([
    db().from('members').select('*').eq('trip_id', tripId).order('joined_at'),
    db().from('stops').select('*').eq('trip_id', tripId).order('position'),
    db()
      .from('expenses')
      .select('*')
      .eq('trip_id', tripId)
      .order('expense_date')
      .order('created_at'),
    db()
      .from('activities')
      .select('*')
      .eq('trip_id', tripId)
      .order('created_at', { ascending: false })
      .limit(30),
  ]);

  const expenses = (expenseRows ?? []) as Expense[];
  const ids = expenses.map((e) => e.id);
  let splits: ExpenseSplit[] = [];
  if (ids.length > 0) {
    const { data } = await db()
      .from('expense_splits')
      .select('*')
      .in('expense_id', ids);
    splits = (data ?? []) as ExpenseSplit[];
  }
  const splitsByExpense = new Map<string, ExpenseSplit[]>();
  for (const split of splits) {
    const list = splitsByExpense.get(split.expense_id ?? '') ?? [];
    list.push(split);
    splitsByExpense.set(split.expense_id ?? '', list);
  }

  return {
    trip,
    members: (memberRows ?? []) as Member[],
    stops: (stopRows ?? []) as Stop[],
    expenses: expenses.map((e) => ({
      ...e,
      splits: splitsByExpense.get(e.id) ?? [],
    })),
    activities: (activityRows ?? []) as Activity[],
  };
}

export async function logActivity(
  tripId: string,
  actorId: string | null,
  kind: string,
  detail: Record<string, unknown> = {},
) {
  await db()
    .from('activities')
    .insert({ trip_id: tripId, actor_id: actorId, kind, detail });
}
