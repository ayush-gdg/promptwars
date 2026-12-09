import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase/server';

export async function GET() {
  try {
    const { error } = await db().from('trips').select('id').limit(1);
    if (error) throw new Error(error.message);
    return NextResponse.json({
      ok: true,
      data: { status: 'up', database: 'up' },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: `Dependency check failed: ${(error as Error).message}`,
        data: { status: 'degraded', database: 'down' },
      },
      { status: 503 },
    );
  }
}
