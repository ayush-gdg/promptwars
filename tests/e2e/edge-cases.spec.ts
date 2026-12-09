import { expect, test, type APIRequestContext } from '@playwright/test';

type JsonOptions = {
  method?: 'GET' | 'POST' | 'PATCH';
  data?: unknown;
  headers?: Record<string, string>;
};

async function json(
  request: APIRequestContext,
  path: string,
  options: JsonOptions = {},
) {
  const { method = 'GET', data, headers } = options;
  const response = await request.fetch(path, { method, data, headers });
  expect(
    response.ok(),
    `${method} ${path} -> ${response.status()}`,
  ).toBeTruthy();
  return (await response.json()).data;
}

test('Section 5 edge cases hold end to end', async ({ request }) => {
  const username = `edge${Date.now()}`;
  const account = await json(request, '/api/accounts/signup', {
    method: 'POST',
    data: { name: 'Aman', username, password: 'password123' },
  });
  const session = { 'X-Session-Token': account.token };
  const trip = await json(request, '/api/trips', {
    method: 'POST',
    headers: session,
    data: {
      name: 'Edge Case Trip',
      origin: 'Delhi',
      destination: 'Jaipur',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      countryCode: 'IN',
      creatorName: 'Aman',
    },
  });
  const adminHeaders = { Authorization: `Bearer ${trip.token}`, ...session };

  // A second member joins; a pre-join expense must not include them by default.
  const guest = await json(request, `/api/trips/${trip.tripId}/members`, {
    method: 'POST',
    data: { name: 'Neha' },
  });
  const expense = await json(request, `/api/trips/${trip.tripId}/expenses`, {
    method: 'POST',
    headers: adminHeaders,
    data: {
      title: 'Pre-join dinner',
      amountMinor: 10000,
      category: 'food',
      expenseDate: '2026-12-01',
      paidBy: trip.member.id,
      splitType: 'equal',
      isFixed: false,
      participants: [
        { memberId: trip.member.id },
        { memberId: guest.member.id },
      ],
    },
  });

  let analysis = await json(request, `/api/trips/${trip.tripId}/analysis`, {
    headers: adminHeaders,
  });
  const beforeOverride = analysis.balances.find(
    (b: { memberId: string }) => b.memberId === guest.member.id,
  );
  expect(beforeOverride.consumedMinor).toBe(0);

  // Admin override explicitly includes the late joiner in that earlier expense.
  await json(request, `/api/trips/${trip.tripId}/expenses/${expense.id}`, {
    method: 'PATCH',
    headers: adminHeaders,
    data: { overrides: [{ memberId: guest.member.id, override: 'include' }] },
  });
  analysis = await json(request, `/api/trips/${trip.tripId}/analysis`, {
    headers: adminHeaders,
  });
  const afterOverride = analysis.balances.find(
    (b: { memberId: string }) => b.memberId === guest.member.id,
  );
  expect(afterOverride.consumedMinor).toBe(10000);

  // Early leave: no later expense is charged to that member.
  await json(request, `/api/trips/${trip.tripId}/members/${guest.member.id}`, {
    method: 'PATCH',
    headers: adminHeaders,
    data: { left: true, leftDate: '2026-12-05' },
  });
  await json(request, `/api/trips/${trip.tripId}/expenses`, {
    method: 'POST',
    headers: adminHeaders,
    data: {
      title: 'After exit',
      amountMinor: 9000,
      category: 'transport',
      expenseDate: '2026-12-10',
      paidBy: trip.member.id,
      splitType: 'equal',
      isFixed: false,
      participants: [
        { memberId: trip.member.id },
        { memberId: guest.member.id },
      ],
    },
  });
  analysis = await json(request, `/api/trips/${trip.tripId}/analysis`, {
    headers: adminHeaders,
  });
  const afterExit = analysis.balances.find(
    (b: { memberId: string }) => b.memberId === guest.member.id,
  );
  expect(afterExit.consumedMinor).toBe(10000);

  // Mid-route insertion and mode change are visible to all members.
  const first = await json(request, `/api/trips/${trip.tripId}/stops`, {
    method: 'POST',
    headers: adminHeaders,
    data: { name: 'Ajmer', position: 0, modeToNext: 'train' },
  });
  const second = await json(request, `/api/trips/${trip.tripId}/stops`, {
    method: 'POST',
    headers: adminHeaders,
    data: { name: 'Pushkar', position: 1, modeToNext: 'car' },
  });
  await json(request, `/api/trips/${trip.tripId}/stops/${first.id}`, {
    method: 'PATCH',
    headers: adminHeaders,
    data: { position: 1, modeToNext: 'bus' },
  });
  const snapshot = await json(request, `/api/trips/${trip.tripId}`, {
    headers: adminHeaders,
  });
  const stops = snapshot.stops.filter(
    (s: { trip_id: string }) => s.trip_id === trip.tripId,
  );
  expect(stops.map((s: { name: string }) => s.name).slice(0, 2)).toEqual([
    'Pushkar',
    'Ajmer',
  ]);
  expect(
    stops.find((s: { name: string }) => s.name === 'Ajmer').mode_to_next,
  ).toBe('bus');
  expect(second.name).toBe('Pushkar');
});
