import { NextResponse } from 'next/server';

export class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;
  constructor(message: string, status = 400, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export function ok(data: unknown, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function fail(
  message: string,
  status = 400,
  fields?: Record<string, string>,
) {
  return NextResponse.json({ ok: false, error: message, fields }, { status });
}

export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof ApiError)
      return fail(error.message, error.status, error.fields);
    if (
      error instanceof Error &&
      error.message.includes('Supabase is not configured')
    ) {
      return fail(error.message, 503);
    }
    console.error('[tripsplit]', error);
    return fail('Something went wrong. Please try again.', 500);
  }
}

export async function json<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new ApiError('Invalid JSON body', 400);
  }
}
