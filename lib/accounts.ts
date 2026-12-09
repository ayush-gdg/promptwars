import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '');
}

export function validUsername(value: string): boolean {
  return /^[a-z0-9_]{3,20}$/.test(value);
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return (
    candidate.length === expected.length && timingSafeEqual(candidate, expected)
  );
}

export function newSessionToken(): string {
  return randomBytes(32).toString('hex');
}

export type Membership = {
  tripId: string;
  code: string;
  name: string;
  status: string;
  memberId: string;
  token: string;
};

export async function membershipsForUser(userId: string) {
  const { db } = await import('./supabase/server');
  const { data } = await db()
    .from('members')
    .select(
      'id, trip_id, left_date, trips(join_code, name, status), member_tokens(token)',
    )
    .eq('user_id', userId)
    .is('left_date', null);

  return (data ?? []).flatMap((row) => {
    const trip = Array.isArray(row.trips) ? row.trips[0] : row.trips;
    const tokenRow = Array.isArray(row.member_tokens)
      ? row.member_tokens[0]
      : row.member_tokens;
    if (!trip || !tokenRow?.token) return [];
    return [
      {
        tripId: row.trip_id as string,
        code: trip.join_code as string,
        name: trip.name as string,
        status: trip.status as string,
        memberId: row.id as string,
        token: tokenRow.token as string,
      },
    ];
  });
}
