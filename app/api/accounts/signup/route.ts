import {
  hashPassword,
  newSessionToken,
  normalizeUsername,
  validUsername,
} from '@/lib/accounts';
import { ApiError, handle, json, ok } from '@/lib/http';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { db } from '@/lib/supabase/server';

type Body = { name?: string; username?: string; password?: string };

export async function POST(request: Request) {
  return handle(async () => {
    const limited = await rateLimit(`signup:${clientIp(request)}`, 20, 15 * 60);
    if (!limited.ok) {
      throw new ApiError(
        'Too many accounts created from this network. Try again later.',
        429,
      );
    }
    const body = await json<Body>(request);
    const name = body.name?.trim() ?? '';
    const username = normalizeUsername(body.username ?? '');
    const password = body.password ?? '';

    const fields: Record<string, string> = {};
    if (name.length < 2) fields.name = 'Enter your name';
    if (!validUsername(username))
      fields.username = '3–20 letters, numbers or underscores';
    if (password.length < 6) fields.password = 'At least 6 characters';
    if (Object.keys(fields).length)
      throw new ApiError('Please check the form', 400, fields);

    const { data: existing } = await db()
      .from('users')
      .select('id')
      .eq('username', username)
      .maybeSingle();
    if (existing)
      throw new ApiError('That username is already taken', 409, {
        username: 'Already taken',
      });

    const { data: user, error } = await db()
      .from('users')
      .insert({ username, name, password_hash: hashPassword(password) })
      .select('id, username, name')
      .single();
    if (error || !user)
      throw new Error(error?.message ?? 'Could not create account');

    const token = newSessionToken();
    const { error: sessionError } = await db()
      .from('sessions')
      .insert({ token, user_id: user.id });
    if (sessionError) throw new Error(sessionError.message);

    return ok({ token, account: user, memberships: [] }, 201);
  });
}
