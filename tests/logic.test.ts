import { describe, expect, it } from 'vitest';
import { buildAnalysis } from '../lib/analysis';
import { computeBalances } from '../lib/balances';
import {
  COUNTRIES,
  currencyForCountry,
  flagEmoji,
  minorDigits,
} from '../lib/countries';
import { eligibleMemberIds } from '../lib/eligibility';
import { formatMoney, majorToMinor, minorToInput } from '../lib/format';
import { normalizeExact, splitMinor } from '../lib/money';
import { simplifyDebts } from '../lib/settlement';
import type { Expense, Member } from '../lib/types';

const member = (
  id: string,
  join_date: string,
  left_date: string | null = null,
): Member => ({
  id,
  trip_id: 't1',
  name: id,
  role: 'member',
  joined_at: `${join_date}T00:00:00Z`,
  join_date,
  left_at: null,
  left_date,
  colour: '#000',
  created_at: `${join_date}T00:00:00Z`,
});

const expense = (
  id: string,
  amount_minor: number,
  expense_date: string,
  paid_by: string,
  participants: string[],
  overrides: Record<string, 'include' | 'exclude'> = {},
  split_type: 'equal' | 'exact' = 'equal',
): Expense => ({
  id,
  trip_id: 't1',
  title: id,
  amount_minor,
  category: 'other',
  expense_date,
  paid_by,
  split_type,
  is_fixed: false,
  created_by: null,
  created_at: `${expense_date}T00:00:00Z`,
  splits: participants.map((member_id) => ({
    member_id,
    exact_minor: null,
    override: overrides[member_id] ?? null,
  })),
});

describe('country and currency', () => {
  it('derives currency and minor digits from country', () => {
    expect(currencyForCountry('IN')).toEqual({ currency: 'INR', digits: 2 });
    expect(currencyForCountry('jp')).toEqual({ currency: 'JPY', digits: 0 });
    expect(currencyForCountry('KW')).toEqual({ currency: 'KWD', digits: 3 });
    expect(currencyForCountry('XX')).toBeUndefined();
    expect(minorDigits('JPY')).toBe(0);
    expect(COUNTRIES.length).toBeGreaterThan(70);
    expect(flagEmoji('IN')).not.toBe('🏳');
  });

  it('formats money in the chosen currency', () => {
    expect(formatMoney(124000, 'INR', 2)).toContain('1,240');
    expect(formatMoney(1000, 'JPY', 0)).toContain('¥1,000');
    expect(formatMoney(1234, 'KWD', 3)).toContain('1.234');
    expect(formatMoney(490000, 'INR', 2, { signed: true })).toContain('+');
  });

  it('converts major amounts to integer minor units without drift', () => {
    expect(majorToMinor('1250.50', 2)).toBe(125050);
    expect(majorToMinor('1.005', 2)).toBe(101);
    expect(majorToMinor('1000', 0)).toBe(1000);
    expect(majorToMinor('1.234', 3)).toBe(1234);
    expect(majorToMinor('abc', 2)).toBeNull();
    expect(minorToInput(125050, 2)).toBe('1250.50');
    expect(minorToInput(1000, 0)).toBe('1000');
  });
});

describe('splitting', () => {
  it('splits unevenly with exact totals and deterministic order', () => {
    const a = splitMinor(100, ['a', 'b', 'c']);
    expect(a).toEqual({ a: 34, b: 33, c: 33 });
    expect(Object.values(a).reduce((x, y) => x + y, 0)).toBe(100);
    expect(splitMinor(100, ['c', 'a', 'b'])).toEqual(a);
    expect(splitMinor(1, ['a', 'b', 'c'])).toEqual({ a: 1, b: 0, c: 0 });
    expect(splitMinor(0, ['a', 'b'])).toEqual({ a: 0, b: 0 });
  });

  it('normalises exact splits with positive and negative residuals', () => {
    expect(normalizeExact({ a: 40, b: 30, c: 30 }, 101)).toEqual({
      a: 41,
      b: 30,
      c: 30,
    });
    expect(normalizeExact({ a: 60, b: 30, c: 30 }, 101)).toEqual({
      a: 41,
      b: 30,
      c: 30,
    });
    expect(normalizeExact({ a: 50, b: 20, c: 20 }, 101)).toEqual({
      a: 61,
      b: 20,
      c: 20,
    });
    expect(() => normalizeExact({}, 100)).toThrow();
  });
});

describe('eligibility and balances', () => {
  const members = [
    member('aman', '2026-12-01'),
    member('riya', '2026-12-01'),
    member('karan', '2026-12-01'),
    member('neha', '2026-12-04'),
  ];

  it('excludes late joiners and early leavers, honours overrides', () => {
    const early = expense('e1', 100000, '2026-12-02', 'aman', ['aman', 'neha']);
    expect(eligibleMemberIds(early, members)).toEqual(['aman']);

    const included = expense(
      'e2',
      100000,
      '2026-12-02',
      'aman',
      ['aman', 'neha'],
      { neha: 'include' },
    );
    expect(eligibleMemberIds(included, members)).toEqual(['aman', 'neha']);

    const left = member('karan', '2026-12-01', '2026-12-03');
    const later = expense('e3', 100000, '2026-12-05', 'riya', [
      'karan',
      'riya',
    ]);
    expect(eligibleMemberIds(later, [riyaMember(), left])).toEqual(['riya']);
  });

  function riyaMember() {
    return member('riya', '2026-12-01');
  }

  it('matches the worked Rajasthan scenario', () => {
    const expenses = [
      expense('hotel', 900000, '2026-12-01', 'aman', ['aman', 'riya', 'karan']),
      expense('dinner', 240000, '2026-12-02', 'riya', [
        'aman',
        'riya',
        'karan',
      ]),
      expense('scooter', 120000, '2026-12-04', 'karan', [
        'aman',
        'riya',
        'karan',
        'neha',
      ]),
    ];
    const balances = computeBalances(expenses, members);
    const byId = Object.fromEntries(balances.map((b) => [b.memberId, b]));
    expect(byId.aman.netMinor).toBe(490000);
    expect(byId.riya.netMinor).toBe(-170000);
    expect(byId.karan.netMinor).toBe(-290000);
    expect(byId.neha.netMinor).toBe(-30000);
    expect(byId.neha.consumedMinor).toBe(30000);
    expect(byId.aman.consumedMinor).toBe(410000);

    const analysis = buildAnalysis(expenses, members);
    expect(analysis.totalMinor).toBe(1260000);
    expect(analysis.settlement).toHaveLength(3);
    expect(analysis.settlement.reduce((s, p) => s + p.amountMinor, 0)).toBe(
      490000,
    );
  });

  it('nets out a payer who is also in the split', () => {
    const balances = computeBalances(
      [expense('self', 300, '2026-12-01', 'aman', ['aman'])],
      members,
    );
    expect(balances.find((b) => b.memberId === 'aman')?.netMinor).toBe(0);
  });
});

describe('debt simplification', () => {
  it('collapses circular debt and stays under n-1 transfers', () => {
    const payments = simplifyDebts([
      { memberId: 'a', paidMinor: 100, consumedMinor: 0, netMinor: 100 },
      { memberId: 'b', paidMinor: 100, consumedMinor: 200, netMinor: -100 },
      { memberId: 'c', paidMinor: 100, consumedMinor: 100, netMinor: 0 },
    ]);
    expect(payments).toEqual([{ from: 'b', to: 'a', amountMinor: 100 }]);
    expect(payments.length).toBeLessThanOrEqual(2);
  });

  it('handles several debtors and creditors exactly', () => {
    const payments = simplifyDebts([
      { memberId: 'a', paidMinor: 500, consumedMinor: 0, netMinor: 500 },
      { memberId: 'b', paidMinor: 300, consumedMinor: 0, netMinor: 300 },
      { memberId: 'c', paidMinor: 0, consumedMinor: 600, netMinor: -600 },
      { memberId: 'd', paidMinor: 0, consumedMinor: 200, netMinor: -200 },
    ]);
    expect(payments.reduce((s, p) => s + p.amountMinor, 0)).toBe(800);
    expect(payments.length).toBeLessThanOrEqual(3);
  });
});
