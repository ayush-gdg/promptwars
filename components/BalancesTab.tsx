'use client';

import { Wallet } from 'lucide-react';
import { computeBalances } from '@/lib/balances';
import { formatMoney } from '@/lib/format';
import type { Expense, Member, Trip } from '@/lib/types';
import { Avatar, EmptyState } from './ui';

export function BalancesTab({
  trip,
  expenses,
  members,
  currentMemberId,
}: {
  trip: Trip;
  expenses: Expense[];
  members: Member[];
  currentMemberId: string | null;
}) {
  const balances = computeBalances(expenses, members);
  const me = balances.find((b) => b.memberId === currentMemberId);
  const byId = new Map(members.map((m) => [m.id, m]));

  if (expenses.length === 0) {
    return (
      <section>
        <div className="section-head">
          <Wallet size={18} strokeWidth={1.75} />
          <h2>Balances</h2>
        </div>
        <EmptyState title="All square">
          Add an expense and the running balances will appear here.
        </EmptyState>
      </section>
    );
  }

  return (
    <section>
      <div className="section-head">
        <Wallet size={18} strokeWidth={1.75} />
        <h2>Balances</h2>
        <span className="stamp ml-auto">LIVE STATEMENT</span>
      </div>

      {me && (
        <div className="rule-bottom mb-6 pb-6">
          <div className="stamp">Your position</div>
          <div
            className="display num mt-2"
            style={{
              fontSize: 'clamp(2rem, 9vw, 3.75rem)',
              overflowWrap: 'anywhere',
              color:
                me.netMinor === 0
                  ? 'var(--md-sys-color-on-surface)'
                  : me.netMinor > 0
                    ? 'var(--md-sys-color-tertiary)'
                    : 'var(--md-sys-color-error)',
            }}
          >
            {formatMoney(
              Math.abs(me.netMinor),
              trip.currency_code,
              trip.minor_digits,
            )}
          </div>
          <div className="stamp mt-2">
            {me.netMinor > 0
              ? 'OWED TO YOU'
              : me.netMinor < 0
                ? 'YOU OWE THE GROUP'
                : 'ALL SETTLED'}
          </div>
          <div className="mt-5 flex gap-8 text-sm">
            <div>
              <span className="stamp block">Paid</span>
              <span className="num">
                {formatMoney(
                  me.paidMinor,
                  trip.currency_code,
                  trip.minor_digits,
                )}
              </span>
            </div>
            <div>
              <span className="stamp block">Your share</span>
              <span className="num">
                {formatMoney(
                  me.consumedMinor,
                  trip.currency_code,
                  trip.minor_digits,
                )}
              </span>
            </div>
          </div>
        </div>
      )}

      <ul className="m-0 list-none p-0">
        {balances
          .slice()
          .sort((a, b) => b.netMinor - a.netMinor)
          .map((balance) => {
            const member = byId.get(balance.memberId);
            if (!member) return null;
            return (
              <li
                key={balance.memberId}
                className="rule-bottom flex items-center gap-3 py-3"
              >
                <Avatar name={member.name} colour={member.colour} size={30} />
                <span className="flex-1 text-sm font-semibold">
                  {member.name}
                </span>
                <span className="stamp hidden sm:block">
                  paid{' '}
                  {formatMoney(
                    balance.paidMinor,
                    trip.currency_code,
                    trip.minor_digits,
                  )}{' '}
                  · used{' '}
                  {formatMoney(
                    balance.consumedMinor,
                    trip.currency_code,
                    trip.minor_digits,
                  )}
                </span>
                <span
                  className="num text-sm font-semibold"
                  style={{
                    color:
                      balance.netMinor > 0
                        ? 'var(--md-sys-color-tertiary)'
                        : balance.netMinor < 0
                          ? 'var(--md-sys-color-error)'
                          : 'var(--md-sys-color-on-surface-variant)',
                  }}
                >
                  {formatMoney(
                    balance.netMinor,
                    trip.currency_code,
                    trip.minor_digits,
                    { signed: true },
                  )}
                </span>
              </li>
            );
          })}
      </ul>
    </section>
  );
}
