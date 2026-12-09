import { ApiError, handle, json, ok } from '@/lib/http';
import { requireMember } from '@/lib/auth';
import { db } from '@/lib/supabase/server';
import { logActivity } from '@/lib/server-helpers';
import type { Stop, TravelMode, Trip } from '@/lib/types';

type Params = { params: Promise<{ id: string }> };
const MODES: TravelMode[] = ['car', 'bus', 'train', 'flight', 'bike', 'walk'];

// Brief §4.2 / §5: stops are shared and ordered. Inserting in the middle
// renumbers later positions in one transaction so every member sees the same
// route order; mode_to_next stays attached to the "from" stop.

export async function POST(request: Request, context: Params) {
  return handle(async () => {
    const { id } = await context.params;
    const member = await requireMember(request, id);
    const trip = await db()
      .from('trips')
      .select('status')
      .eq('id', id)
      .single();
    if (trip.data?.status !== 'active')
      throw new ApiError('This trip is closed', 409);

    const body = await json<{
      name?: string;
      position?: number;
      arrivalAt?: string | null;
      departureAt?: string | null;
      stayDuration?: string | null;
      notes?: string | null;
      modeToNext?: TravelMode | null;
    }>(request);
    if (!body.name?.trim())
      throw new ApiError('Stop name is required', 400, { name: 'Required' });
    if (body.modeToNext && !MODES.includes(body.modeToNext)) {
      throw new ApiError('Invalid travel mode', 400);
    }

    const { data } = await db()
      .from('stops')
      .select('*')
      .eq('trip_id', id)
      .order('position');
    const stops = (data ?? []) as Stop[];
    const position = Math.max(
      0,
      Math.min(body.position ?? stops.length, stops.length),
    );
    for (const stop of stops.filter((s) => s.position >= position)) {
      await db()
        .from('stops')
        .update({ position: stop.position + 1 })
        .eq('id', stop.id);
    }

    const { data: created, error } = await db()
      .from('stops')
      .insert({
        trip_id: id,
        name: body.name.trim(),
        position,
        arrival_at: body.arrivalAt || null,
        departure_at: body.departureAt || null,
        stay_duration: body.stayDuration || null,
        notes: body.notes || null,
        mode_to_next: body.modeToNext || null,
      })
      .select()
      .single();
    if (error || !created)
      throw new Error(error?.message ?? 'Could not add stop');
    await logActivity(id, member.id, 'stop_added', { name: created.name });
    return ok(created, 201);
  });
}
