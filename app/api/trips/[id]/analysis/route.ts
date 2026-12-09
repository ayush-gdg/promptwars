import { buildAnalysis, paidVsConsumed } from '@/lib/analysis';
import { requireMember } from '@/lib/auth';
import { handle, ok } from '@/lib/http';
import { loadSnapshot } from '@/lib/server-helpers';

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Params) {
  return handle(async () => {
    const { id } = await context.params;
    await requireMember(request, id);
    const snapshot = await loadSnapshot(id);
    const analysis = buildAnalysis(snapshot.expenses, snapshot.members);
    return ok({
      ...analysis,
      paidVsConsumed: paidVsConsumed(snapshot.expenses, snapshot.members),
    });
  });
}
