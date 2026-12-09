import { handle, ok } from '@/lib/http';
import { findTripByCode } from '@/lib/server-helpers';

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> },
) {
  return handle(async () => {
    const { code } = await context.params;
    const trip = await findTripByCode(code);
    return ok({ id: trip.id, joinCode: trip.join_code });
  });
}
