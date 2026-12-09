import { ApiError, handle, json, ok } from '@/lib/http';
import { requireMember } from '@/lib/auth';
import { db } from '@/lib/supabase/server';
import { logActivity } from '@/lib/server-helpers';
import type { Category, Override, SplitType } from '@/lib/types';

type Params = { params: Promise<{ id: string }> };
const CATEGORIES: Category[] = [
  'stay',
  'food',
  'transport',
  'activities',
  'shopping',
  'other',
];

type Participant = {
  memberId: string;
  exactMinor?: number | null;
  override?: Override;
};
type Body = {
  title?: string;
  amountMinor?: number;
  category?: Category;
  expenseDate?: string;
  paidBy?: string;
  splitType?: SplitType;
  isFixed?: boolean;
  participants?: Participant[];
};

export async function POST(request: Request, context: Params) {
  return handle(async () => {
    const { id } = await context.params;
    const member = await requireMember(request, id);
    const trip = await db()
      .from('trips')
      .select('status')
      .eq('id', id)
      .single();
    if (trip.data?.status !== 'active')
      throw new ApiError('This trip is closed', 409);

    const body = await json<Body>(request);
    const fields: Record<string, string> = {};
    if (!body.title?.trim()) fields.title = 'Title is required';
    if (
      !body.amountMinor ||
      body.amountMinor <= 0 ||
      !Number.isInteger(body.amountMinor)
    ) {
      fields.amount = 'Enter an amount greater than zero';
    }
    if (!body.expenseDate) fields.expenseDate = 'Date is required';
    if (!body.paidBy) fields.paidBy = 'Choose who paid';
    if (body.category && !CATEGORIES.includes(body.category))
      fields.category = 'Invalid category';
    if (Object.keys(fields).length)
      throw new ApiError('Please check the form', 400, fields);

    const { data: memberRows } = await db()
      .from('members')
      .select('id')
      .eq('trip_id', id);
    const validIds = new Set((memberRows ?? []).map((m) => m.id));
    if (!validIds.has(body.paidBy!))
      throw new ApiError('Payer is not in this trip', 400);

    const participants = [...(body.participants ?? [])];
    if (!participants.some((p) => p.memberId === body.paidBy)) {
      participants.push({ memberId: body.paidBy! });
    }
    if (participants.length === 0)
      throw new ApiError('Choose who to split with', 400);
    for (const p of participants) {
      if (!validIds.has(p.memberId))
        throw new ApiError('A selected member is not in this trip', 400);
    }

    const { data: expense, error } = await db()
      .from('expenses')
      .insert({
        trip_id: id,
        title: body.title!.trim(),
        amount_minor: body.amountMinor!,
        category: body.category ?? 'other',
        expense_date: body.expenseDate!,
        paid_by: body.paidBy!,
        split_type: body.splitType ?? 'equal',
        is_fixed: body.isFixed ?? false,
        created_by: member.id,
      })
      .select()
      .single();
    if (error || !expense)
      throw new Error(error?.message ?? 'Could not add expense');

    const { error: splitError } = await db()
      .from('expense_splits')
      .insert(
        participants.map((p) => ({
          expense_id: expense.id,
          member_id: p.memberId,
          exact_minor: body.splitType === 'exact' ? (p.exactMinor ?? 0) : null,
          override: p.override ?? null,
        })),
      );
    if (splitError) throw new Error(splitError.message);
    await logActivity(id, member.id, 'expense_added', {
      title: expense.title,
      amount: expense.amount_minor,
    });
    return ok({ id: expense.id }, 201);
  });
}
