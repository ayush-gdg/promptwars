import { describe, expect, it } from 'vitest';
import { eligibleMemberIds } from '../lib/eligibility';
import type { Expense, Member, Override } from '../lib/types';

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

const makeExpense = (splits: Array<[string, Override]>): Expense => ({
  id: 'e1',
  trip_id: 't1',
  title: 'Expense',
  amount_minor: 300,
  category: 'other',
  expense_date: '2026-12-02',
  paid_by: 'a',
  split_type: 'equal',
  is_fixed: false,
  created_by: 'a',
  created_at: '2026-12-02T00:00:00Z',
  splits: splits.map(([member_id, override]) => ({
    member_id,
    override,
    exact_minor: null,
  })),
});

describe('eligibility overrides and edge rows', () => {
  const members = [
    member('a', '2026-12-01'),
    member('b', '2026-12-03'),
    member('c', '2026-12-01', '2026-12-01'),
  ];

  it('ignores rows for members that no longer exist', () => {
    expect(
      eligibleMemberIds(
        makeExpense([
          ['ghost', null],
          ['a', null],
        ]),
        members,
      ),
    ).toEqual(['a']);
  });

  it('honours explicit exclude even for an otherwise eligible member', () => {
    expect(eligibleMemberIds(makeExpense([['a', 'exclude']]), members)).toEqual(
      [],
    );
  });

  it('honours explicit include for a late joiner', () => {
    expect(eligibleMemberIds(makeExpense([['b', 'include']]), members)).toEqual(
      ['b'],
    );
  });

  it('excludes a member who left before the expense date', () => {
    expect(eligibleMemberIds(makeExpense([['c', null]]), members)).toEqual([]);
  });
});
