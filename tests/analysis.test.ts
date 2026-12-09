import { describe, expect, it } from 'vitest';
import { buildAnalysis, expenseShares, paidVsConsumed } from '../lib/analysis';
import type { Expense, Member } from '../lib/types';

const member = (id: string, name: string): Member => ({
  id,
  trip_id: 't1',
  name,
  role: 'member',
  joined_at: '2026-12-01T00:00:00Z',
  join_date: '2026-12-01',
  left_at: null,
  left_date: null,
  colour: '#000',
  created_at: '2026-12-01T00:00:00Z',
});

const members = [
  member('a', 'Aman'),
  member('b', 'Riya'),
  member('c', 'Karan'),
];
const expenses: Expense[] = [
  {
    id: 'e1',
    trip_id: 't1',
    title: 'Hotel',
    amount_minor: 900000,
    category: 'stay',
    expense_date: '2026-12-01',
    paid_by: 'a',
    split_type: 'equal',
    is_fixed: true,
    created_by: 'a',
    created_at: '2026-12-01T00:00:00Z',
    splits: ['a', 'b', 'c'].map((member_id) => ({
      member_id,
      exact_minor: null,
      override: null,
    })),
  },
  {
    id: 'e2',
    trip_id: 't1',
    title: 'Dinner',
    amount_minor: 100,
    category: 'food',
    expense_date: '2026-12-02',
    paid_by: 'b',
    split_type: 'exact',
    is_fixed: false,
    created_by: 'b',
    created_at: '2026-12-02T00:00:00Z',
    splits: ['a', 'b', 'c'].map((member_id, index) => ({
      member_id,
      exact_minor: index === 0 ? 33 : 34,
      override: null,
    })),
  },
];

describe('analysis helpers', () => {
  it('builds totals, categories, days and settlement', () => {
    const analysis = buildAnalysis(expenses, members);
    expect(analysis.totalMinor).toBe(900100);
    expect(analysis.category.map((c) => c.category)).toEqual(['stay', 'food']);
    expect(analysis.days.map((d) => d.date)).toEqual([
      '2026-12-01',
      '2026-12-02',
    ]);
    expect(
      analysis.settlement.reduce((sum, p) => sum + p.amountMinor, 0),
    ).toBeGreaterThan(0);
  });

  it('returns paid vs consumed per member', () => {
    const rows = paidVsConsumed(expenses, members);
    expect(rows).toHaveLength(3);
    expect(rows.find((row) => row.memberId === 'a')?.paidMinor).toBe(900000);
  });

  it('computes exact shares that sum to the expense total', () => {
    const shares = expenseShares(expenses[1], members);
    expect(Object.values(shares).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('handles an empty trip with no expenses', () => {
    const analysis = buildAnalysis([], members);
    expect(analysis.totalMinor).toBe(0);
    expect(analysis.category).toEqual([]);
    expect(analysis.days).toEqual([]);
    expect(analysis.settlement).toEqual([]);
  });

  it('falls back to the other category for unknown categories', () => {
    const unknown = {
      ...expenses[0],
      category: 'unknown' as (typeof expenses)[number]['category'],
    };
    expect(buildAnalysis([unknown], members).category[0].category).toBe(
      'other',
    );
  });
});
