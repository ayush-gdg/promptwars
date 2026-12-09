import { ApiError, handle, json, ok } from '@/lib/http';
import { requireAdmin, requireMember } from '@/lib/auth';
import { db, unwrap } from '@/lib/supabase/server';
import { logActivity } from '@/lib/server-helpers';
import type { Member, Trip } from '@/lib/types';

type Params = { params: Promise<{ id: string; memberId: string }> };

export async function PATCH(request: Request, context: Params) {
  return handle(async () => {
    const { id, memberId } = await context.params;
    const actor = await requireMember(request, id);
    const isSelf = actor.id === memberId;
    const isAdmin = actor.role === 'admin';
    if (!isSelf && !isAdmin)
      throw new ApiError('Not allowed to update this member', 403);
    const trip = await unwrap<Trip>(
      db().from('trips').select('*').eq('id', id).maybeSingle(),
    );
    if (trip.status !== 'active')
      throw new ApiError('This trip is closed', 409);

    const body = await json<{
      role?: string;
      left?: boolean;
      leftDate?: string;
    }>(request);
    if (isSelf && body.role !== undefined) {
      throw new ApiError('Only an admin can change roles', 403);
    }
    const patch: Record<string, unknown> = {};
    if (body.role === 'admin' || body.role === 'member') patch.role = body.role;
    if (body.left === true) {
      const date = body.leftDate ?? new Date().toISOString().slice(0, 10);
      patch.left_date = date;
      patch.left_at = `${date}T23:59:59Z`;
    } else if (body.left === false) {
      patch.left_date = null;
      patch.left_at = null;
    }
    if (Object.keys(patch).length === 0)
      throw new ApiError('Nothing to update', 400);

    const { error } = await db()
      .from('members')
      .update(patch)
      .eq('id', memberId)
      .eq('trip_id', id);
    if (error) throw new Error(error.message);
    await logActivity(
      id,
      actor.id,
      body.left === true ? 'member_left' : 'member_updated',
      {
        memberId,
        ...patch,
      },
    );
    const updated = await unwrap<Member>(
      db().from('members').select('*').eq('id', memberId).maybeSingle(),
    );
    return ok(updated);
  });
}
