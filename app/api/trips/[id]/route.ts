import { ApiError, handle, json, ok } from '@/lib/http';
import { requireAdmin, requireMember } from '@/lib/auth';
import { loadSnapshot, logActivity } from '@/lib/server-helpers';
import { db } from '@/lib/supabase/server';

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Params) {
  return handle(async () => {
    const { id } = await context.params;
    await requireMember(request, id);
    return ok(await loadSnapshot(id));
  });
}

export async function PATCH(request: Request, context: Params) {
  return handle(async () => {
    const { id } = await context.params;
    const admin = await requireAdmin(request, id);
    const body = await json<Record<string, unknown>>(request);
    const allowed = ['name', 'origin', 'destination', 'start_date', 'end_date'];
    const patch: Record<string, unknown> = {};
    for (const key of allowed) {
      if (typeof body[key] === 'string' && body[key]) patch[key] = body[key];
    }

    if (body.status === 'closed') {
      patch.status = 'closed';
      patch.closed_at = new Date().toISOString();
      await logActivity(id, admin.id, 'trip_closed', {});
    } else if (body.status === 'active') {
      patch.status = 'active';
      patch.closed_at = null;
      await logActivity(id, admin.id, 'trip_reopened', {});
    }

    if (Object.keys(patch).length === 0)
      throw new ApiError('Nothing to update', 400);
    const { data, error } = await db()
      .from('trips')
      .update(patch)
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return ok(data);
  });
}
