// Shared rate limiting backed by Supabase. The counter lives in Postgres so
// every serverless instance enforces the same window. The key is the endpoint
// plus client IP; the SQL function resets expired windows atomically.
export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return (
    forwarded?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

type RateLimitRow = { allowed: boolean; retry_after: number };

export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
) {
  const { db } = await import('./supabase/server');
  const { data, error } = await db().rpc('rate_limit_check', {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  // If the limiter migration has not been applied yet, keep the app usable.
  // Once supabase/rate-limit.sql is run, every instance shares the counter.
  if (error) return { ok: true, retryAfter: 0 };
  const row = (Array.isArray(data) ? data[0] : data) as RateLimitRow | null;
  return {
    ok: Boolean(row?.allowed),
    retryAfter: Math.max(1, row?.retry_after ?? 1),
  };
}
