import { NextResponse } from 'next/server';
import { normalizeUsername, validUsername } from '@/lib/accounts';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { db } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const limited = await rateLimit(`check:${clientIp(request)}`, 60, 60);
  if (!limited.ok) {
    return NextResponse.json(
      { ok: false, error: 'Too many username checks. Try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter) } },
    );
  }
  const username = normalizeUsername(
    new URL(request.url).searchParams.get('username') ?? '',
  );
  if (!validUsername(username)) {
    return NextResponse.json({
      ok: true,
      data: { valid: false, available: false },
    });
  }
  const { data, error } = await db()
    .from('users')
    .select('id')
    .eq('username', username)
    .maybeSingle();
  if (error) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Account database is not ready. Run supabase/accounts.sql.',
      },
      { status: 503 },
    );
  }
  return NextResponse.json({
    ok: true,
    data: { valid: true, available: !data },
  });
}
