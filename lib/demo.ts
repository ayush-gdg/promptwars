import { db } from './supabase/server';

const DEMO_CODE = 'DEMO01';
const TRIP_ID = '11111111-1111-1111-1111-111111111111';
export const DEMO_MEMBERS = {
  Aman: 'a0000000-0000-0000-0000-000000000001',
  Riya: 'a0000000-0000-0000-0000-000000000002',
  Karan: 'a0000000-0000-0000-0000-000000000003',
  Neha: 'a0000000-0000-0000-0000-000000000004',
};
const EXPENSE = {
  hotel: 'c0000000-0000-0000-0000-000000000001',
  dinner: 'c0000000-0000-0000-0000-000000000002',
  scooter: 'c0000000-0000-0000-0000-000000000003',
};
const PALETTE = ['#0B6B6E', '#0FA3A8', '#2ED4C7', '#82ECE4'];

// Public demo tokens: the demo trip is resettable and contains no real data.
// Fixed tokens let repeat visits skip a full re-seed.
export const DEMO_TOKENS: Record<string, string> = {
  Aman: 'demo-aman-token',
  Riya: 'demo-riya-token',
  Karan: 'demo-karan-token',
  Neha: 'demo-neha-token',
};

export async function demoExists() {
  const { data } = await db()
    .from('trips')
    .select('id, join_code')
    .eq('join_code', DEMO_CODE)
    .maybeSingle();
  return data;
}

// Recreates the Rajasthan scenario with batched writes (one insert per table).
export async function seedDemo() {
  await db().from('trips').delete().eq('join_code', DEMO_CODE);

  const { data: trip, error: tripError } = await db()
    .from('trips')
    .insert({
      id: TRIP_ID,
      join_code: DEMO_CODE,
      name: 'Rajasthan Trip',
      origin: 'Delhi',
      destination: 'Udaipur',
      start_date: '2026-12-01',
      end_date: '2026-12-06',
      country_code: 'IN',
      currency_code: 'INR',
      minor_digits: 2,
      status: 'active',
      created_by: DEMO_MEMBERS.Aman,
    })
    .select()
    .single();
  if (tripError || !trip)
    throw new Error(tripError?.message ?? 'Could not create demo trip');

  const people = [
    { name: 'Aman' as const, date: '2026-12-01' },
    { name: 'Riya' as const, date: '2026-12-01' },
    { name: 'Karan' as const, date: '2026-12-01' },
    { name: 'Neha' as const, date: '2026-12-04' },
  ];

  const { error: membersError } = await db()
    .from('members')
    .insert(
      people.map((person, index) => ({
        id: DEMO_MEMBERS[person.name],
        trip_id: TRIP_ID,
        name: person.name,
        role: index === 0 ? 'admin' : 'member',
        joined_at: `${person.date}T09:00:00Z`,
        join_date: person.date,
        colour: PALETTE[index % PALETTE.length],
      })),
    );
  if (membersError) throw new Error(membersError.message);

  const { error: tokensError } = await db()
    .from('member_tokens')
    .insert(
      people.map((person) => ({
        member_id: DEMO_MEMBERS[person.name],
        token: DEMO_TOKENS[person.name],
      })),
    );
  if (tokensError) throw new Error(tokensError.message);

  const stops = [
    {
      name: 'Delhi',
      position: 0,
      mode_to_next: 'train',
      arrive: '2026-12-01T08:00:00Z',
      depart: '2026-12-01T20:00:00Z',
      stay: null,
      notes: 'Departure from home',
    },
    {
      name: 'Jaipur',
      position: 1,
      mode_to_next: 'car',
      arrive: '2026-12-02T08:00:00Z',
      depart: '2026-12-03T10:00:00Z',
      stay: '1 night',
      notes: 'Hotel booked in advance',
    },
    {
      name: 'Ajmer',
      position: 2,
      mode_to_next: 'bus',
      arrive: '2026-12-03T14:00:00Z',
      depart: '2026-12-04T09:00:00Z',
      stay: '1 night',
      notes: 'Added on Day 3',
    },
    {
      name: 'Pushkar',
      position: 3,
      mode_to_next: 'bus',
      arrive: '2026-12-04T11:00:00Z',
      depart: '2026-12-05T09:00:00Z',
      stay: '1 night',
      notes: 'Lake and market',
    },
    {
      name: 'Udaipur',
      position: 4,
      mode_to_next: null,
      arrive: '2026-12-05T17:00:00Z',
      depart: '2026-12-06T18:00:00Z',
      stay: '1 night',
      notes: 'Trip ends',
    },
  ];

  const expenses = [
    {
      id: EXPENSE.hotel,
      title: 'Jaipur hotel booking',
      amount: 900000,
      date: '2026-12-01',
      paid: 'Aman' as const,
      category: 'stay',
      fixed: true,
      split: ['Aman', 'Riya', 'Karan'],
    },
    {
      id: EXPENSE.dinner,
      title: 'Dinner in Jaipur',
      amount: 240000,
      date: '2026-12-02',
      paid: 'Riya' as const,
      category: 'food',
      fixed: false,
      split: ['Aman', 'Riya', 'Karan'],
    },
    {
      id: EXPENSE.scooter,
      title: 'Scooter rental',
      amount: 120000,
      date: '2026-12-04',
      paid: 'Karan' as const,
      category: 'transport',
      fixed: false,
      split: ['Aman', 'Riya', 'Karan', 'Neha'],
    },
  ];

  const [stopsResult, expensesResult, activitiesResult] = await Promise.all([
    db()
      .from('stops')
      .insert(
        stops.map((stop) => ({
          trip_id: TRIP_ID,
          name: stop.name,
          position: stop.position,
          mode_to_next: stop.mode_to_next,
          arrival_at: stop.arrive,
          departure_at: stop.depart,
          stay_duration: stop.stay,
          notes: stop.notes,
        })),
      ),
    db()
      .from('expenses')
      .insert(
        expenses.map((expense) => ({
          id: expense.id,
          trip_id: TRIP_ID,
          title: expense.title,
          amount_minor: expense.amount,
          category: expense.category,
          expense_date: expense.date,
          paid_by: DEMO_MEMBERS[expense.paid],
          split_type: 'equal',
          is_fixed: expense.fixed,
          created_by: DEMO_MEMBERS[expense.paid],
        })),
      ),
    db()
      .from('activities')
      .insert([
        {
          trip_id: TRIP_ID,
          actor_id: DEMO_MEMBERS.Aman,
          kind: 'trip_created',
          detail: {},
        },
        {
          trip_id: TRIP_ID,
          actor_id: DEMO_MEMBERS.Aman,
          kind: 'stop_added',
          detail: { name: 'Ajmer' },
        },
        {
          trip_id: TRIP_ID,
          actor_id: DEMO_MEMBERS.Neha,
          kind: 'joined',
          detail: {},
        },
      ]),
  ]);
  for (const [label, result] of [
    ['stops', stopsResult],
    ['expenses', expensesResult],
    ['activities', activitiesResult],
  ] as const) {
    if (result.error)
      throw new Error(result.error.message ?? `Could not seed ${label}`);
  }

  const { error: splitsError } = await db()
    .from('expense_splits')
    .insert(
      expenses.flatMap((expense, index) =>
        expense.split.map((name, splitIndex) => ({
          id: `d0000000-0000-0000-0000-${String(index * 4 + splitIndex + 1).padStart(12, '0')}`,
          expense_id: expense.id,
          member_id: DEMO_MEMBERS[name as keyof typeof DEMO_MEMBERS],
          exact_minor: null,
          override: null,
        })),
      ),
    );
  if (splitsError) throw new Error(splitsError.message);

  return { trip, tokens: DEMO_TOKENS };
}
