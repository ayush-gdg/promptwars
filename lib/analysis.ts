import { computeBalances } from './balances';
import { eligibleMemberIds } from './eligibility';
import { normalizeExact, splitMinor } from './money';
import { simplifyDebts } from './settlement';
import type { Analysis, Category, Expense, Member } from './types';

const CATEGORIES: Category[] = [
  'stay',
  'food',
  'transport',
  'activities',
  'shopping',
  'other',
];

export function buildAnalysis(
  expenses: Expense[],
  members: Member[],
): Analysis {
  const balances = computeBalances(expenses, members);
  const totalMinor = expenses.reduce((sum, e) => sum + e.amount_minor, 0);

  const categoryTotals: Record<string, number> = {};
  const dayTotals: Record<string, number> = {};
  for (const expense of expenses) {
    const category = CATEGORIES.includes(expense.category)
      ? expense.category
      : 'other';
    categoryTotals[category] =
      (categoryTotals[category] ?? 0) + expense.amount_minor;
    dayTotals[expense.expense_date] =
      (dayTotals[expense.expense_date] ?? 0) + expense.amount_minor;
  }

  const category = CATEGORIES.filter((c) => (categoryTotals[c] ?? 0) > 0).map(
    (c) => ({
      category: c,
      minor: categoryTotals[c],
      percent:
        totalMinor === 0
          ? 0
          : Math.round((categoryTotals[c] / totalMinor) * 100),
    }),
  );

  const days = Object.keys(dayTotals)
    .sort()
    .map((date) => ({ date, minor: dayTotals[date] }));

  return {
    totalMinor,
    balances,
    category,
    days,
    settlement: simplifyDebts(balances),
  };
}

// Paid vs consumed is derived from balances; exported here for the chart.
export function paidVsConsumed(expenses: Expense[], members: Member[]) {
  return computeBalances(expenses, members).map((b) => ({
    memberId: b.memberId,
    paidMinor: b.paidMinor,
    consumedMinor: b.consumedMinor,
  }));
}

export function expenseShares(
  expense: Expense,
  members: Member[],
): Record<string, number> {
  const ids = eligibleMemberIds(expense, members);
  if (ids.length === 0) return {};
  const exactRows = (expense.splits ?? []).filter(
    (row) => ids.includes(row.member_id) && row.exact_minor !== null,
  );
  if (expense.split_type === 'exact' && exactRows.length === ids.length) {
    const supplied: Record<string, number> = {};
    for (const row of exactRows) supplied[row.member_id] = row.exact_minor ?? 0;
    return normalizeExact(supplied, expense.amount_minor);
  }
  return splitMinor(expense.amount_minor, ids);
}
