import { hashPassword, verifyPassword } from '@/lib/accounts';
import { userFromSession } from '@/lib/auth';
import { ApiError, handle, json, ok } from '@/lib/http';
import { db } from '@/lib/supabase/server';

type Body = { currentPassword?: string; newPassword?: string };

export async function POST(request: Request) {
  return handle(async () => {
    const user = await userFromSession(request);
    if (!user) throw new ApiError('Not signed in', 401);

    const body = await json<Body>(request);
    const currentPassword = body.currentPassword ?? '';
    const newPassword = body.newPassword ?? '';

    const fields: Record<string, string> = {};
    if (!currentPassword)
      fields.currentPassword = 'Enter your current password';
    if (newPassword.length < 6) fields.newPassword = 'At least 6 characters';
    if (Object.keys(fields).length)
      throw new ApiError('Please check the form', 400, fields);

    const { data: account } = await db()
      .from('users')
      .select('password_hash')
      .eq('id', user.id)
      .maybeSingle();
    if (!account || !verifyPassword(currentPassword, account.password_hash)) {
      throw new ApiError('Current password is incorrect', 401, {
        currentPassword: 'Incorrect password',
      });
    }
    if (currentPassword === newPassword) {
      throw new ApiError('Choose a different password', 400, {
        newPassword: 'Must differ from the current password',
      });
    }

    const { error } = await db()
      .from('users')
      .update({ password_hash: hashPassword(newPassword) })
      .eq('id', user.id);
    if (error) throw new Error(error.message);

    // Security: a password change revokes every session on every device,
    // including the one making the request.
    const { error: sessionError } = await db()
      .from('sessions')
      .delete()
      .eq('user_id', user.id);
    if (sessionError) throw new Error(sessionError.message);

    return ok({ changed: true, revoked: true });
  });
}
