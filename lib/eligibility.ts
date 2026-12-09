import type { Expense, ExpenseSplit, Member } from './types';

// Brief §4.3: late joiners and early leavers. Eligibility is computed at READ
// time so a later admin override always recomputes correctly. Membership is
// compared at DATE level, matching the join/leave dates stored per member.
export function eligibleMemberIds(
  expense: Expense,
  members: Member[],
): string[] {
  const rows: ExpenseSplit[] = expense.splits ?? [];

  const ids = rows
    .filter((row) => {
      // An explicit admin decision always wins.
      if (row.override === 'exclude') return false;
      const member = members.find((m) => m.id === row.member_id);
      if (!member) return false;
      if (row.override === 'include') return true;
      const joinedInTime = member.join_date <= expense.expense_date;
      const notLeftYet =
        !member.left_date || member.left_date >= expense.expense_date;
      return joinedInTime && notLeftYet;
    })
    .map((row) => row.member_id);

  // Strict rule: a late joiner is never charged for an earlier expense unless
  // the admin explicitly includes them above. If the payer falls in that
  // window they remain a creditor, which is the intended behaviour.
  return [...new Set(ids)].sort();
}
