import { describe, expect, it, vi } from 'vitest';

const mockRows = vi.hoisted(() => ({ value: [] as unknown[] }));

vi.mock('../../lib/supabase/server', () => {
  const query = {
    select: () => query,
    eq: () => query,
    is: async () => ({ data: mockRows.value, error: null }),
  };
  return { db: () => ({ from: () => query }) };
});

import { membershipsForUser } from '../../lib/accounts';

describe('membershipsForUser', () => {
  it('maps account memberships with trip codes and member tokens', async () => {
    mockRows.value = [
      {
        id: 'm1',
        trip_id: 't1',
        trips: [{ join_code: 'ABC123', name: 'Trip One', status: 'active' }],
        member_tokens: [{ token: 'tok1' }],
      },
    ];
    const result = await membershipsForUser('u1');
    expect(result).toEqual([
      {
        tripId: 't1',
        code: 'ABC123',
        name: 'Trip One',
        status: 'active',
        memberId: 'm1',
        token: 'tok1',
      },
    ]);
  });

  it('skips rows without trip data or tokens', async () => {
    mockRows.value = [
      {
        id: 'm2',
        trip_id: 't2',
        trips: null,
        member_tokens: [{ token: 'tok2' }],
      },
      {
        id: 'm3',
        trip_id: 't3',
        trips: [{ join_code: 'XYZ789', name: 'Trip Three', status: 'active' }],
        member_tokens: [],
      },
    ];
    expect(await membershipsForUser('u2')).toEqual([]);
  });
});
