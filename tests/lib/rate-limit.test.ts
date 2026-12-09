import { describe, expect, it } from 'vitest';
import { clientIp, rateLimit } from '../../lib/rate-limit';

describe('rate limiting', () => {
  it('allows up to the limit then reports retryAfter', () => {
    const key = `test-${Date.now()}-limit`;
    expect(rateLimit(key, 2, 60_000).ok).toBe(true);
    expect(rateLimit(key, 2, 60_000).ok).toBe(true);
    const third = rateLimit(key, 2, 60_000);
    expect(third.ok).toBe(false);
    expect(third.retryAfter).toBeGreaterThan(0);
  });

  it('starts a new window when it has expired', () => {
    const key = `test-${Date.now()}-expiry`;
    expect(rateLimit(key, 1, -1).ok).toBe(true);
    expect(rateLimit(key, 1, -1).ok).toBe(true);
  });

  it('extracts the client IP from proxy headers', () => {
    expect(
      clientIp(
        new Request('http://x/', {
          headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' },
        }),
      ),
    ).toBe('1.2.3.4');
    expect(
      clientIp(
        new Request('http://x/', { headers: { 'x-real-ip': '9.8.7.6' } }),
      ),
    ).toBe('9.8.7.6');
    expect(clientIp(new Request('http://x/'))).toBe('unknown');
  });
});
