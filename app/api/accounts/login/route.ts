import {
  membershipsForUser,
  newSessionToken,
  normalizeUsername,
  verifyPassword,
} from '@/lib/accounts';
import { ApiError, handle, json, ok } from '@/lib/http';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { db } from '@/lib/supabase/server';

type Body = { username?: string; password?: string };

export async function POST(request: Request) {
  return handle(async () => {
    const limited = await rateLimit(`login:${clientIp(request)}`, 30, 15 * 60);
    if (!limited.ok) {
      throw new ApiError('Too many login attempts. Try again later.', 429);
    }
    const body = await json<Body>(request);
    const username = normalizeUsername(body.username ?? '');
    const password = body.password ?? '';
    if (!username || !password) {
      throw new ApiError('Enter your username and password', 400);
    }

    const { data: user } = await db()
      .from('users')
      .select('id, username, name, password_hash')
      .eq('username', username)
      .maybeSingle();
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw new ApiError('Incorrect username or password', 401);
    }

    const token = newSessionToken();
    const { error } = await db()
      .from('sessions')
      .insert({ token, user_id: user.id });
    if (error) throw new Error(error.message);

    const memberships = await membershipsForUser(user.id);
    return ok({
      token,
      account: { id: user.id, username: user.username, name: user.name },
      memberships,
    });
  });
}
