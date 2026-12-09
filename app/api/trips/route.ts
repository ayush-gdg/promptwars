import { userFromSession } from '@/lib/auth';
import { ApiError, handle, json, ok } from '@/lib/http';
import { currencyForCountry, minorDigits, COUNTRIES } from '@/lib/countries';
import { db } from '@/lib/supabase/server';
import { newJoinCode, newToken } from '@/lib/server-helpers';
import type { Member, Trip } from '@/lib/types';

type CreateBody = {
  name?: string;
  origin?: string;
  destination?: string;
  startDate?: string;
  endDate?: string;
  countryCode?: string;
  currencyCode?: string;
  creatorName?: string;
};

export async function POST(request: Request) {
  return handle(async () => {
    const body = await json<CreateBody>(request);
    const user = await userFromSession(request);
    const errors: Record<string, string> = {};
    if (!body.name?.trim()) errors.name = 'Trip name is required';
    if (!body.origin?.trim()) errors.origin = 'Origin is required';
    if (!body.destination?.trim())
      errors.destination = 'Destination is required';
    if (!body.startDate) errors.startDate = 'Start date is required';
    if (!body.endDate) errors.endDate = 'End date is required';
    if (body.startDate && body.endDate && body.endDate < body.startDate) {
      errors.endDate = 'End date must be after start date';
    }
    if (Object.keys(errors).length)
      throw new ApiError('Please check the form', 400, errors);

    const derived = currencyForCountry(body.countryCode ?? null);
    const fallback = COUNTRIES.find((c) => c.currency === body.currencyCode);
    const currency = derived?.currency ?? fallback?.currency;
    if (!currency)
      throw new ApiError('Please choose a valid country or currency', 400);

    const code = newJoinCode();
    const { data: trip, error: tripError } = await db()
      .from('trips')
      .insert({
        join_code: code,
        name: body.name!.trim(),
        origin: body.origin!.trim(),
        destination: body.destination!.trim(),
        start_date: body.startDate!,
        end_date: body.endDate!,
        country_code: derived
          ? (body.countryCode ?? '').toUpperCase()
          : (fallback?.code ?? 'US'),
        currency_code: currency,
        minor_digits: derived?.digits ?? minorDigits(currency),
        status: 'active',
      })
      .select()
      .single();
    if (tripError || !trip)
      throw new Error(tripError?.message ?? 'Could not create trip');

    const memberId = crypto.randomUUID();
    const token = newToken();
    const today = new Date().toISOString().slice(0, 10);
    const creatorName = user?.name ?? (body.creatorName?.trim() || 'You');
    const { error: memberError } = await db()
      .from('members')
      .insert({
        id: memberId,
        trip_id: (trip as Trip).id,
        user_id: user?.id ?? null,
        name: creatorName,
        role: 'admin',
        joined_at: new Date().toISOString(),
        join_date: today,
        colour: '#E0462E',
      });
    if (memberError) throw new Error(memberError.message);
    const { error: tokenError } = await db()
      .from('member_tokens')
      .insert({ member_id: memberId, token });
    if (tokenError) throw new Error(tokenError.message);
    await db()
      .from('trips')
      .update({ created_by: memberId })
      .eq('id', (trip as Trip).id);

    // Seed the route with the trip's own origin and destination, so every new
    // trip opens with those two entries already in place.
    const { error: stopsError } = await db()
      .from('stops')
      .insert([
        {
          trip_id: (trip as Trip).id,
          name: (trip as Trip).origin,
          position: 0,
        },
        {
          trip_id: (trip as Trip).id,
          name: (trip as Trip).destination,
          position: 1,
        },
      ]);
    if (stopsError) throw new Error(stopsError.message);

    await db()
      .from('activities')
      .insert({
        trip_id: (trip as Trip).id,
        actor_id: memberId,
        kind: 'trip_created',
        detail: {},
      });

    return ok(
      {
        trip,
        tripId: (trip as Trip).id,
        joinCode: code,
        token,
        member: { id: memberId, name: creatorName, role: 'admin' } as Member,
      },
      201,
    );
  });
}
