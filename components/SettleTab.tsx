'use client';

import {
  ArrowRightLeft,
  CalendarDays,
  ChartPie,
  Copy,
  Download,
  UsersRound,
} from 'lucide-react';
import { BarRows, DonutSVG, PairedBars } from './charts';
import { useAnalysis } from '@/lib/client';
import { formatMoney } from '@/lib/format';
import type { Member, Trip } from '@/lib/types';
import { Button, EmptyState, Skeleton, useToast } from './ui';

export function SettleTab({
  trip,
  members,
  tripId,
}: {
  trip: Trip;
  members: Member[];
  tripId: string;
}) {
  const { data: analysis, isLoading, error } = useAnalysis(tripId);
  const toast = useToast();
  const name = (id: string) =>
    members.find((m) => m.id === id)?.name ?? 'Unknown';
  const money = (minor: number) =>
    formatMoney(minor, trip.currency_code, trip.minor_digits);

  if (isLoading && !analysis) {
    return (
      <section>
        <div className="section-head">
          <h2>Settlement</h2>
        </div>
        <div className="space-y-4">
          <Skeleton height={90} />
          <Skeleton height={180} />
          <Skeleton height={140} />
        </div>
      </section>
    );
  }
  if (error || !analysis) {
    return (
      <section>
        <div className="section-head">
          <h2>Settlement</h2>
        </div>
        <EmptyState title="Could not load analysis">
          {error?.message ?? 'Try again shortly.'}
        </EmptyState>
      </section>
    );
  }
  if (analysis.totalMinor === 0) {
    return (
      <section>
        <div className="section-head">
          <h2>Settlement</h2>
        </div>
        <EmptyState title="Nothing to settle">
          Add expenses to see the analysis and settlement plan.
        </EmptyState>
      </section>
    );
  }

  const summary = [
    `${trip.name} — settlement (${trip.status === 'closed' ? 'final' : 'preview'})`,
    `Total: ${money(analysis.totalMinor)}`,
    ...analysis.balances.map(
      (b) =>
        `${name(b.memberId)}: paid ${money(b.paidMinor)}, share ${money(b.consumedMinor)}, net ${money(b.netMinor)}`,
    ),
    'Payments:',
    ...analysis.settlement.map(
      (p) => `${name(p.from)} pays ${name(p.to)} ${money(p.amountMinor)}`,
    ),
  ].join('\n');

  return (
    <section>
      <div className="section-head">
        <h2>Settlement</h2>
        <span className="stamp">
          {trip.status === 'closed' ? 'FINAL' : 'LIVE PREVIEW'}
        </span>
      </div>

      <div className="rule-bottom mb-6 grid grid-cols-2 gap-4 pb-6 sm:grid-cols-4">
        {[
          ['Total spend', money(analysis.totalMinor)],
          ['Travellers', String(members.length)],
          ['Categories', String(analysis.category.length)],
          ['Payments', String(analysis.settlement.length)],
        ].map(([label, value]) => (
          <div key={label}>
            <div className="stamp">{label}</div>
            <div className="num mt-1 text-xl sm:text-2xl">{value}</div>
          </div>
        ))}
      </div>

      <div className="rule-bottom mb-6 pb-6">
        <div className="stamp mb-4 flex items-center gap-2">
          <ChartPie size={16} strokeWidth={1.75} /> WHERE THE MONEY WENT
        </div>
        <DonutSVG
          items={analysis.category.map((c) => ({
            label: c.category,
            minor: c.minor,
          }))}
          currency={trip.currency_code}
          digits={trip.minor_digits}
          total={analysis.totalMinor}
        />
      </div>

      <div className="rule-bottom mb-6 pb-6">
        <div className="stamp mb-4">02 / SPENDING BY DAY</div>
        <BarRows
          items={analysis.days.map((d) => ({
            label: d.date.slice(5),
            minor: d.minor,
          }))}
          currency={trip.currency_code}
          digits={trip.minor_digits}
        />
      </div>

      <div className="rule-bottom mb-6 pb-6">
        <div className="stamp mb-4">03 / PAID VS CONSUMED</div>
        <PairedBars
          items={analysis.paidVsConsumed.map((p) => ({
            label: name(p.memberId),
            paid: p.paidMinor,
            consumed: p.consumedMinor,
          }))}
          currency={trip.currency_code}
          digits={trip.minor_digits}
        />
      </div>

      <div className="mb-6">
        <div className="stamp mb-4">
          04 / PAY THESE PEOPLE · {analysis.settlement.length} TRANSACTIONS
        </div>
        {analysis.settlement.length === 0 ? (
          <p className="text-sm">Everyone is square. No payments needed.</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {analysis.settlement.map((payment, index) => (
              <li
                key={`${payment.from}-${payment.to}-${index}`}
                className="settle-row rule-bottom row-in"
              >
                <span className="stamp num">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="min-w-0 truncate font-semibold">
                  {name(payment.from)}
                </span>
                <span className="border-error inline-block w-8 flex-none border-t-2" />
                <span className="min-w-0 truncate font-semibold">
                  {name(payment.to)}
                </span>
                <span className="num settle-amount text-lg font-semibold">
                  {money(payment.amountMinor)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-6 flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="small"
            onClick={() => {
              void navigator.clipboard?.writeText(summary);
              toast('Settlement copied');
            }}
          >
            <Copy size={13} /> Copy summary
          </Button>
          <Button
            variant="outline"
            size="small"
            onClick={() => {
              const csv = [
                'person,paid,share,net',
                ...analysis.balances.map((b) =>
                  [
                    name(b.memberId),
                    b.paidMinor,
                    b.consumedMinor,
                    b.netMinor,
                  ].join(','),
                ),
              ].join('\n');
              const blob = new Blob([csv], { type: 'text/csv' });
              const url = URL.createObjectURL(blob);
              const anchor = document.createElement('a');
              anchor.href = url;
              anchor.download = 'tripsplit-settlement.csv';
              anchor.click();
              URL.revokeObjectURL(url);
              toast('CSV downloaded');
            }}
          >
            <Download size={13} /> Export CSV
          </Button>
        </div>
      </div>
    </section>
  );
}
