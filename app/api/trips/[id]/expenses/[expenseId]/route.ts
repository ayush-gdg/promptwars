import { ApiError, handle, json, ok } from '@/lib/http';
import { requireAdmin, requireMember } from '@/lib/auth';
import { db } from '@/lib/supabase/server';
import { logActivity } from '@/lib/server-helpers';
import type { Override } from '@/lib/types';

type Params = { params: Promise<{ id: string; expenseId: string }> };

export async function PATCH(request: Request, context: Params) {
  return handle(async () => {
    const { id, expenseId } = await context.params;
    const member = await requireMember(request, id);
    const body = await json<{
      title?: string;
      amountMinor?: number;
      category?: string;
      expenseDate?: string;
      paidBy?: string;
      splitType?: 'equal' | 'exact';
      isFixed?: boolean;
      splits?: Array<{ memberId: string; exactMinor: number | null }>;
      overrides?: Array<{ memberId: string; override: Override }>;
    }>(request);

    const patch: Record<string, unknown> = {};
    if (body.title?.trim()) patch.title = body.title.trim();
    if (body.amountMinor && body.amountMinor > 0)
      patch.amount_minor = Math.round(body.amountMinor);
    if (body.category) patch.category = body.category;
    if (body.expenseDate) patch.expense_date = body.expenseDate;
    if (body.paidBy) patch.paid_by = body.paidBy;
    if (body.splitType) patch.split_type = body.splitType;
    if (body.isFixed !== undefined) patch.is_fixed = body.isFixed;

    if (Object.keys(patch).length > 0) {
      const { error } = await db()
        .from('expenses')
        .update(patch)
        .eq('id', expenseId)
        .eq('trip_id', id);
      if (error) throw new Error(error.message);
    }

    if (body.splits) {
      // Replace the participant list while preserving existing overrides,
      // then apply any explicit admin overrides supplied in this request.
      const { data: existingRows } = await db()
        .from('expense_splits')
        .select('member_id, override')
        .eq('expense_id', expenseId);
      const overrides = new Map<string, Override>(
        (existingRows ?? []).map((row) => [
          row.member_id,
          row.override as Override,
        ]),
      );
      if (body.overrides) {
        await requireAdmin(request, id);
        for (const item of body.overrides)
          overrides.set(item.memberId, item.override);
      }
      const { error: deleteError } = await db()
        .from('expense_splits')
        .delete()
        .eq('expense_id', expenseId);
      if (deleteError) throw new Error(deleteError.message);
      const { error: insertError } = await db()
        .from('expense_splits')
        .insert(
          body.splits.map((split) => ({
            expense_id: expenseId,
            member_id: split.memberId,
            exact_minor: split.exactMinor,
            override: overrides.get(split.memberId) ?? null,
          })),
        );
      if (insertError) throw new Error(insertError.message);
    } else if (body.overrides) {
      await requireAdmin(request, id);
      for (const item of body.overrides) {
        const { data: existing } = await db()
          .from('expense_splits')
          .select('id')
          .eq('expense_id', expenseId)
          .eq('member_id', item.memberId)
          .maybeSingle();
        if (existing) {
          await db()
            .from('expense_splits')
            .update({ override: item.override })
            .eq('id', existing.id);
        } else {
          await db().from('expense_splits').insert({
            expense_id: expenseId,
            member_id: item.memberId,
            exact_minor: null,
            override: item.override,
          });
        }
      }
    }
    await logActivity(id, member.id, 'expense_updated', { expenseId });
    const { data } = await db()
      .from('expenses')
      .select('*')
      .eq('id', expenseId)
      .single();
    return ok(data);
  });
}

export async function DELETE(request: Request, context: Params) {
  return handle(async () => {
    const { id, expenseId } = await context.params;
    const member = await requireMember(request, id);
    const { data: expense } = await db()
      .from('expenses')
      .select('created_by')
      .eq('id', expenseId)
      .eq('trip_id', id)
      .maybeSingle();
    if (!expense) throw new ApiError('Expense not found', 404);
    if (member.role !== 'admin' && expense.created_by !== member.id) {
      throw new ApiError(
        'Only the creator or an admin can delete this expense',
        403,
      );
    }
    const { error } = await db()
      .from('expenses')
      .delete()
      .eq('id', expenseId)
      .eq('trip_id', id);
    if (error) throw new Error(error.message);
    return ok({ deleted: true });
  });
}
