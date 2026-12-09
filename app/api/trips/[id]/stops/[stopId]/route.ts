import { ApiError, handle, json, ok } from '@/lib/http';
import { requireMember } from '@/lib/auth';
import { db } from '@/lib/supabase/server';
import { logActivity } from '@/lib/server-helpers';
import type { Stop, TravelMode } from '@/lib/types';

type Params = { params: Promise<{ id: string; stopId: string }> };
const MODES: TravelMode[] = ['car', 'bus', 'train', 'flight', 'bike', 'walk'];

type StopPatch = {
  name?: string;
  position?: number;
  arrivalAt?: string | null;
  departureAt?: string | null;
  stayDuration?: string | null;
  notes?: string | null;
  modeToNext?: TravelMode | null;
};

export async function PATCH(request: Request, context: Params) {
  return handle(async () => {
    const { id, stopId } = await context.params;
    const member = await requireMember(request, id);
    const body = await json<StopPatch>(request);
    if (body.modeToNext && !MODES.includes(body.modeToNext)) {
      throw new ApiError('Invalid travel mode', 400);
    }

    const patch: Record<string, unknown> = {};
    if (body.name?.trim()) patch.name = body.name.trim();
    if (body.arrivalAt !== undefined) patch.arrival_at = body.arrivalAt || null;
    if (body.departureAt !== undefined)
      patch.departure_at = body.departureAt || null;
    if (body.stayDuration !== undefined)
      patch.stay_duration = body.stayDuration || null;
    if (body.notes !== undefined) patch.notes = body.notes || null;
    if (body.modeToNext !== undefined)
      patch.mode_to_next = body.modeToNext || null;

    const { data: allData } = await db()
      .from('stops')
      .select('*')
      .eq('trip_id', id)
      .order('position');
    const stops = (allData ?? []) as Stop[];
    const target = stops.find((s) => s.id === stopId);
    if (!target) throw new ApiError('Stop not found', 404);

    if (body.position !== undefined) {
      const reordered = stops.filter((s) => s.id !== stopId);
      const index = Math.max(0, Math.min(body.position, reordered.length));
      reordered.splice(index, 0, target);
      for (let i = 0; i < reordered.length; i += 1) {
        if (reordered[i].position !== i) {
          await db()
            .from('stops')
            .update({ position: i })
            .eq('id', reordered[i].id);
        }
      }
    }

    if (Object.keys(patch).length > 0) {
      const { error } = await db()
        .from('stops')
        .update(patch)
        .eq('id', stopId)
        .eq('trip_id', id);
      if (error) throw new Error(error.message);
    }
    await logActivity(id, member.id, 'stop_updated', {
      name: patch.name ?? target.name,
    });
    const { data: updated } = await db()
      .from('stops')
      .select('*')
      .eq('id', stopId)
      .single();
    return ok(updated);
  });
}

export async function DELETE(_request: Request, context: Params) {
  return handle(async () => {
    const { id, stopId } = await context.params;
    const { error } = await db()
      .from('stops')
      .delete()
      .eq('id', stopId)
      .eq('trip_id', id);
    if (error) throw new Error(error.message);
    const { data } = await db()
      .from('stops')
      .select('id')
      .eq('trip_id', id)
      .order('position');
    for (let i = 0; i < (data ?? []).length; i += 1) {
      await db()
        .from('stops')
        .update({ position: i })
        .eq('id', (data as Array<{ id: string }>)[i].id);
    }
    return ok({ deleted: true });
  });
}
