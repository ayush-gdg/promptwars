import type { MemberBalance, SettlementPayment } from './types';

// Greedy max-creditor / max-debtor matching: at most n-1 transfers, and it
// collapses circular debts (A->B->C->A) into direct payments.
export function simplifyDebts(balances: MemberBalance[]): SettlementPayment[] {
  const creditors = balances
    .filter((b) => b.netMinor > 0)
    .map((b) => ({ id: b.memberId, amount: b.netMinor }))
    .sort((a, b) => b.amount - a.amount || a.id.localeCompare(b.id));
  const debtors = balances
    .filter((b) => b.netMinor < 0)
    .map((b) => ({ id: b.memberId, amount: -b.netMinor }))
    .sort((a, b) => b.amount - a.amount || a.id.localeCompare(b.id));

  const payments: SettlementPayment[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amount, creditors[j].amount);
    if (pay > 0) {
      payments.push({ from: debtors[i].id, to: creditors[j].id, amountMinor: pay });
    }
    debtors[i].amount -= pay;
    creditors[j].amount -= pay;
    if (debtors[i].amount === 0) i += 1;
    if (creditors[j].amount === 0) j += 1;
  }
  return payments;
}
