import { membershipsForUser } from '@/lib/accounts';
import { userFromSession } from '@/lib/auth';
import { ApiError, handle, ok } from '@/lib/http';

export async function GET(request: Request) {
  return handle(async () => {
    const user = await userFromSession(request);
    if (!user) throw new ApiError('Not signed in', 401);
    const memberships = await membershipsForUser(user.id);
    return ok({
      account: { id: user.id, username: user.username, name: user.name },
      memberships,
    });
  });
}
