import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('../../lib/supabase/server', () => ({ db: () => ({ rpc }) }));

import { clientIp, rateLimit } from '../../lib/rate-limit';

describe('shared rate limiting', () => {
  beforeEach(() => rpc.mockReset());

  it('allows a request when the shared counter is under the limit', async () => {
    rpc.mockResolvedValue({
      data: [{ allowed: true, retry_after: 0 }],
      error: null,
    });
    const result = await rateLimit('test-allow', 2, 60);
    expect(result.ok).toBe(true);
    expect(rpc).toHaveBeenCalledWith('rate_limit_check', {
      p_key: 'test-allow',
      p_limit: 2,
      p_window_seconds: 60,
    });
  });

  it('returns retryAfter when the shared counter is exhausted', async () => {
    rpc.mockResolvedValue({
      data: [{ allowed: false, retry_after: 42 }],
      error: null,
    });
    const result = await rateLimit('test-block', 2, 60);
    expect(result.ok).toBe(false);
    expect(result.retryAfter).toBe(42);
  });

  it('fails open when the migration has not been applied', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { message: 'function missing' },
    });
    expect((await rateLimit('test-fallback', 2, 60)).ok).toBe(true);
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
