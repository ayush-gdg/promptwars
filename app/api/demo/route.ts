import { handle, ok } from '@/lib/http';
import { DEMO_MEMBERS, DEMO_TOKENS, demoExists, seedDemo } from '@/lib/demo';
import { db } from '@/lib/supabase/server';

// Public on purpose: the demo trip is a public, resettable showcase.
// It contains no real user data and no secrets.
export async function POST(request: Request) {
  return handle(async () => {
    const body = await request.json().catch(() => ({}));
    // Default is idempotent: reuse the existing demo unless a reset is asked
    // for. This makes repeat visits fast instead of re-seeding every time.
    if (!body?.reset) {
      const existing = await demoExists();
      if (existing) {
        // Repair demo tokens against the members that actually exist in this
        // trip (older seeds used random member ids).
        const { data: members } = await db()
          .from('members')
          .select('id, name')
          .eq('trip_id', existing.id);
        const byName = new Map(
          (members ?? []).map((member) => [member.name, member.id]),
        );
        const rows = Object.entries(DEMO_TOKENS)
          .map(([name, token]) => ({ member_id: byName.get(name), token }))
          .filter((row) => Boolean(row.member_id));
        if (rows.length > 0) {
          const { error } = await db().from('member_tokens').upsert(rows);
          if (error) throw new Error(error.message);
        }
        return ok({
          joinCode: existing.join_code,
          tripId: existing.id,
          tokens: DEMO_TOKENS,
          seeded: false,
        });
      }
    }

    const { trip, tokens } = await seedDemo();
    return ok({
      joinCode: trip.join_code,
      tripId: trip.id,
      tokens,
      seeded: true,
    });
  });
}
