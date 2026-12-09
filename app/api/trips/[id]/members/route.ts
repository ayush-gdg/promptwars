import { ApiError, handle, json, ok } from '@/lib/http';
import { requireMember, userFromSession } from '@/lib/auth';
import { db, unwrap } from '@/lib/supabase/server';
import { logActivity, newToken } from '@/lib/server-helpers';
import type { Trip } from '@/lib/types';

type Params = { params: Promise<{ id: string }> };

// Brief §4.1: join links work at any time while a trip is active. A signed-in
// user who already belongs to the trip gets their existing token back; if they
// had left, the membership is reactivated instead of creating a duplicate row.
// Their original join_date is kept so expense eligibility stays correct.

export async function GET(request: Request, context: Params) {
  return handle(async () => {
    const { id } = await context.params;
    await requireMember(request, id);
    const { data } = await db()
      .from('members')
      .select('*')
      .eq('trip_id', id)
      .order('joined_at');
    return ok(data ?? []);
  });
}

export async function POST(request: Request, context: Params) {
  return handle(async () => {
    const { id } = await context.params;
    const trip = await unwrap<Trip>(
      db().from('trips').select('*').eq('id', id).maybeSingle(),
    );
    const user = await userFromSession(request);

    // A signed-in account that is already a member gets its existing token back
    // instead of creating a duplicate member row (e.g. on a new device).
    if (user) {
      const { data: existing } = await db()
        .from('members')
        .select('*')
        .eq('trip_id', id)
        .eq('user_id', user.id)
        .maybeSingle();
      if (existing) {
        let member = existing;
        // Rejoining with the same code reactivates the original membership,
        // preserving the original join date and expense eligibility.
        if (existing.left_date) {
          const { data: reactivated, error: reactivateError } = await db()
            .from('members')
            .update({ left_date: null, left_at: null })
            .eq('id', existing.id)
            .select()
            .single();
          if (reactivateError || !reactivated) {
            throw new Error(
              reactivateError?.message ?? 'Could not rejoin trip',
            );
          }
          member = reactivated;
          await logActivity(id, existing.id, 'rejoined', {});
        }
        let { data: tokenRow } = await db()
          .from('member_tokens')
          .select('token')
          .eq('member_id', existing.id)
          .maybeSingle();
        if (!tokenRow?.token) {
          const token = newToken();
          const { error } = await db()
            .from('member_tokens')
            .insert({ member_id: existing.id, token });
          if (error) throw new Error(error.message);
          tokenRow = { token };
        }
        return ok({ token: tokenRow.token, member, existing: true });
      }
    }

    if (trip.status !== 'active')
      throw new ApiError('This trip is closed', 409);
    const body = await json<{ name?: string }>(request);
    const name = body.name?.trim() || user?.name;
    if (!name)
      throw new ApiError('Please enter your name', 400, {
        name: 'Name is required',
      });

    const memberId = crypto.randomUUID();
    const token = newToken();
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const colours = ['#E0462E', '#2F4FA3', '#5C7A60', '#B8873B', '#7A4B8C'];
    const { count } = await db()
      .from('members')
      .select('id', { count: 'exact', head: true })
      .eq('trip_id', id);
    const colour = colours[(count ?? 0) % colours.length];

    const { error } = await db()
      .from('members')
      .insert({
        id: memberId,
        trip_id: id,
        user_id: user?.id ?? null,
        name,
        role: 'member',
        joined_at: now,
        join_date: today,
        colour,
      });
    if (error) throw new Error(error.message);
    const { error: tokenError } = await db()
      .from('member_tokens')
      .insert({ member_id: memberId, token });
    if (tokenError) throw new Error(tokenError.message);
    await logActivity(id, memberId, 'joined', { name });

    return ok(
      {
        token,
        member: {
          id: memberId,
          name,
          role: 'member',
          join_date: today,
          colour,
        },
      },
      201,
    );
  });
}
