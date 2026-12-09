import { eligibleMemberIds } from './eligibility';
import { normalizeExact, splitMinor } from './money';
import type { Expense, Member, MemberBalance } from './types';

// Brief §4.4 / §5: running net balances. A payer who is also in the split is
// charged their own share, so that share cancels rather than creating a debt
// to themselves.

export function computeBalances(
  expenses: Expense[],
  members: Member[],
): MemberBalance[] {
  const balances: Record<string, MemberBalance> = {};
  for (const member of members) {
    balances[member.id] = {
      memberId: member.id,
      paidMinor: 0,
      consumedMinor: 0,
      netMinor: 0,
    };
  }

  for (const expense of expenses) {
    const ids = eligibleMemberIds(expense, members);
    if (ids.length === 0) continue;

    let shares: Record<string, number>;
    const exactRows = (expense.splits ?? []).filter(
      (row) => ids.includes(row.member_id) && row.exact_minor !== null,
    );
    if (expense.split_type === 'exact' && exactRows.length === ids.length) {
      const supplied: Record<string, number> = {};
      for (const row of exactRows)
        supplied[row.member_id] = row.exact_minor ?? 0;
      shares = normalizeExact(supplied, expense.amount_minor);
    } else {
      shares = splitMinor(expense.amount_minor, ids);
    }

    for (const id of ids) {
      if (!balances[id]) continue;
      balances[id].consumedMinor += shares[id] ?? 0;
    }
    if (balances[expense.paid_by]) {
      balances[expense.paid_by].paidMinor += expense.amount_minor;
    }
  }

  for (const balance of Object.values(balances)) {
    balance.netMinor = balance.paidMinor - balance.consumedMinor;
  }
  return Object.values(balances).sort((a, b) =>
    a.memberId.localeCompare(b.memberId),
  );
}
