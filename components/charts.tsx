'use client';

import { formatMoney } from '@/lib/format';

// Material 3 tonal palette roles, used consistently in both charts.
const PALETTE = [
  'var(--md-sys-color-primary)',
  'var(--md-sys-color-secondary)',
  'var(--md-sys-color-tertiary)',
  'var(--md-sys-color-error)',
  'var(--md-sys-color-primary-container)',
  'var(--md-sys-color-outline)',
];

export function DonutSVG({
  items,
  currency,
  digits,
  total,
}: {
  items: Array<{ label: string; minor: number }>;
  currency: string;
  digits: number;
  total: number;
}) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const segments = items.reduce<Array<{ item: (typeof items)[number]; index: number; length: number; dashOffset: number }>>(
    (acc, item, index) => {
      const fraction = total === 0 ? 0 : item.minor / total;
      const length = fraction * circumference;
      const previousEnd = acc.length ? -acc[acc.length - 1].dashOffset : 0;
      acc.push({ item, index, length, dashOffset: -previousEnd });
      return acc;
    },
    [],
  );

  return (
    <div className="flex flex-wrap items-center gap-8">
      <svg viewBox="0 0 120 120" width="168" height="168" role="img" aria-label="Spending by category">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="var(--md-sys-color-outline-variant)" strokeWidth="12" />
        <g transform="rotate(-90 60 60)">
          {segments.map(({ item, index, length, dashOffset }) => (
            <circle
              key={item.label}
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={PALETTE[index % PALETTE.length]}
              strokeWidth="12"
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={dashOffset}
            />
          ))}
        </g>
        <text x="60" y="56" textAnchor="middle" className="num" fontSize="11" fill="var(--md-sys-color-on-surface-variant)">
          TOTAL
        </text>
        <text x="60" y="72" textAnchor="middle" className="num" fontSize="14" fill="var(--md-sys-color-on-surface)">
          {formatMoney(total, currency, digits)}
        </text>
      </svg>
      <ul className="flex-1 min-w-[190px] space-y-2 m-0 p-0 list-none">
        {items.map((item, index) => (
          <li key={item.label} className="flex items-center gap-3 text-sm">
            <span
              style={{ background: PALETTE[index % PALETTE.length], width: 12, height: 12, flex: 'none' }}
            />
            <span className="capitalize flex-1">{item.label}</span>
            <span className="num">{formatMoney(item.minor, currency, digits)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BarRows({
  items,
  currency,
  digits,
}: {
  items: Array<{ label: string; minor: number }>;
  currency: string;
  digits: number;
}) {
  const max = Math.max(...items.map((item) => item.minor), 1);
  if (items.length === 0) return <p className="text-sm text-muted">No spending recorded yet.</p>;
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.label}>
          <div className="flex justify-between text-xs mb-1">
            <span className="stamp">{item.label}</span>
            <span className="num">{formatMoney(item.minor, currency, digits)}</span>
          </div>
          <div style={{ height: 12, borderRadius: 999, background: 'var(--md-sys-color-surface-container-high)', border: '1px solid var(--md-sys-color-outline-variant)', overflow: 'hidden' }}>
            <div
              className="row-in"
              style={{
                height: '100%',
                width: `${Math.max(4, (item.minor / max) * 100)}%`,
                borderRadius: 999,
                background: 'var(--md-sys-color-primary)',
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PairedBars({
  items,
  currency,
  digits,
}: {
  items: Array<{ label: string; paid: number; consumed: number }>;
  currency: string;
  digits: number;
}) {
  const max = Math.max(...items.flatMap((item) => [item.paid, item.consumed]), 1);
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.label}>
          <div className="text-xs stamp mb-1">{item.label}</div>
          <div className="grid grid-cols-2 gap-2">
            {(['paid', 'consumed'] as const).map((kind) => (
              <div key={kind}>
                <div style={{ height: 10, borderRadius: 999, background: 'var(--md-sys-color-surface-container-high)', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${Math.max(4, (item[kind] / max) * 100)}%`,
                      borderRadius: 999,
                      background: kind === 'paid'
                        ? 'var(--md-sys-color-secondary)'
                        : 'var(--md-sys-color-tertiary)',
                    }}
                  />
                </div>
                <div className="num text-[10px] mt-1 text-muted">
                  {kind === 'paid' ? 'paid' : 'used'} {formatMoney(item[kind], currency, digits)}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
