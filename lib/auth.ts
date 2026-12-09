import { ApiError } from './http';
import { db } from './supabase/server';
import type { Member } from './types';

export function tokenFrom(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (header?.toLowerCase().startsWith('bearer '))
    return header.slice(7).trim();
  return new URL(request.url).searchParams.get('token');
}

export async function requireMember(
  request: Request,
  tripId: string,
): Promise<Member> {
  const token = tokenFrom(request);
  if (!token) throw new ApiError('Missing member token', 401);

  const { data: tokenRow } = await db()
    .from('member_tokens')
    .select('member_id')
    .eq('token', token)
    .maybeSingle();
  if (!tokenRow) throw new ApiError('Invalid member token', 401);

  const { data: member } = await db()
    .from('members')
    .select('*')
    .eq('id', tokenRow.member_id)
    .eq('trip_id', tripId)
    .maybeSingle();
  if (!member) throw new ApiError('Not a member of this trip', 403);
  return member as Member;
}

export async function userFromSession(request: Request) {
  const token = request.headers.get('x-session-token');
  if (!token) return null;
  const { data: session } = await db()
    .from('sessions')
    .select('user_id, expires_at')
    .eq('token', token)
    .maybeSingle();
  if (!session || new Date(session.expires_at).getTime() < Date.now())
    return null;
  const { data: user } = await db()
    .from('users')
    .select('id, username, name')
    .eq('id', session.user_id)
    .maybeSingle();
  return user;
}

export async function requireAdmin(
  request: Request,
  tripId: string,
): Promise<Member> {
  const member = await requireMember(request, tripId);
  if (member.role !== 'admin') throw new ApiError('Admin access required', 403);
  return member;
}
