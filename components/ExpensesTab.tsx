'use client';

import { useMemo, useState } from 'react';
import {
  BedDouble,
  Bus,
  Pencil,
  Plus,
  Receipt,
  Shapes,
  ShoppingBag,
  Ticket,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { expenseShares } from '@/lib/analysis';
import { api } from '@/lib/client';
import {
  formatDate,
  formatMoney,
  majorToMinor,
  minorToInput,
} from '@/lib/format';
import type {
  Category,
  Expense,
  Member,
  Override,
  SplitType,
  Trip,
} from '@/lib/types';
import {
  Avatar,
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  SelectField,
  Sheet,
  Tag,
  useToast,
} from './ui';
import { DateField } from './DateField';

const CATEGORIES: Category[] = [
  'stay',
  'food',
  'transport',
  'activities',
  'shopping',
  'other',
];
const CATEGORY_ICONS = {
  stay: BedDouble,
  food: UtensilsCrossed,
  transport: Bus,
  activities: Ticket,
  shopping: ShoppingBag,
  other: Shapes,
};

type Participant = {
  selected: boolean;
  exact: string;
  override: 'auto' | 'include' | 'exclude';
};

export function ExpensesTab({
  trip,
  expenses,
  members,
  currentMemberId,
  refresh,
}: {
  trip: Trip;
  expenses: Expense[];
  members: Member[];
  currentMemberId: string | null;
  refresh: () => void;
}) {
  const toast = useToast();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const me = members.find((m) => m.id === currentMemberId);
  const isAdmin = me?.role === 'admin';

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<Category>('food');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [paidBy, setPaidBy] = useState('');
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [isFixed, setIsFixed] = useState(false);
  const [participants, setParticipants] = useState<Record<string, Participant>>(
    {},
  );

  const grouped = useMemo(() => {
    const map = new Map<string, Expense[]>();
    for (const expense of expenses) {
      const list = map.get(expense.expense_date) ?? [];
      list.push(expense);
      map.set(expense.expense_date, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [expenses]);

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setAmount('');
    setCategory('food');
    setDate(new Date().toISOString().slice(0, 10));
    setPaidBy(currentMemberId ?? members[0]?.id ?? '');
    setSplitType('equal');
    setIsFixed(false);
    setParticipants(
      Object.fromEntries(
        members.map((m) => [
          m.id,
          { selected: true, exact: '', override: 'auto' as const },
        ]),
      ),
    );
    setSheetOpen(true);
  };

  const openEdit = (expense: Expense) => {
    setEditing(expense);
    setTitle(expense.title);
    setAmount(minorToInput(expense.amount_minor, trip.minor_digits));
    setCategory(expense.category);
    setDate(expense.expense_date);
    setPaidBy(expense.paid_by);
    setSplitType(expense.split_type);
    setIsFixed(expense.is_fixed);
    setParticipants(
      Object.fromEntries(
        members.map((m) => {
          const row = expense.splits.find((s) => s.member_id === m.id);
          return [
            m.id,
            {
              selected: Boolean(row) || m.id === expense.paid_by,
              exact:
                row?.exact_minor != null
                  ? minorToInput(row.exact_minor, trip.minor_digits)
                  : '',
              override: row?.override ?? ('auto' as const),
            },
          ];
        }),
      ),
    );
    setSheetOpen(true);
  };

  const toggleParticipant = (id: string) => {
    setParticipants((current) => ({
      ...current,
      [id]: { ...current[id], selected: !current[id]?.selected },
    }));
  };

  const save = async () => {
    const amountMinor = majorToMinor(amount, trip.minor_digits);
    const chosen = members.filter((m) => participants[m.id]?.selected);
    if (!title.trim()) return toast('Enter a title', 'error');
    if (amountMinor === null || amountMinor <= 0)
      return toast('Enter a valid amount', 'error');
    if (chosen.length === 0)
      return toast('Select at least one person to split with', 'error');
    if (!chosen.some((m) => m.id === paidBy)) {
      return toast('The payer must be included in the split', 'error');
    }

    setBusy(true);
    try {
      const selected = chosen.map((m) => ({
        memberId: m.id,
        exactMinor:
          splitType === 'exact'
            ? (majorToMinor(participants[m.id].exact, trip.minor_digits) ?? 0)
            : null,
        override:
          participants[m.id].override === 'auto'
            ? null
            : participants[m.id].override,
      }));
      if (editing) {
        await api(
          `/api/trips/${trip.id}/expenses/${editing.id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              title,
              amountMinor,
              category,
              expenseDate: date,
              paidBy,
              splitType,
              isFixed,
              splits: selected.map((p) => ({
                memberId: p.memberId,
                exactMinor: p.exactMinor,
              })),
              overrides: isAdmin
                ? selected
                    .filter((p) => p.override !== 'auto')
                    .map((p) => ({
                      memberId: p.memberId,
                      override: p.override,
                    }))
                : [],
            }),
          },
          trip.id,
        );
        toast('Expense updated');
      } else {
        await api(
          `/api/trips/${trip.id}/expenses`,
          {
            method: 'POST',
            body: JSON.stringify({
              title,
              amountMinor,
              category,
              expenseDate: date,
              paidBy,
              splitType,
              isFixed,
              participants: selected,
            }),
          },
          trip.id,
        );
        toast('Expense added');
      }
      setSheetOpen(false);
      refresh();
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!editing) return;
    try {
      await api(
        `/api/trips/${trip.id}/expenses/${editing.id}`,
        { method: 'DELETE' },
        trip.id,
      );
      toast('Expense deleted');
      setSheetOpen(false);
      refresh();
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };

  return (
    <section>
      <div className="section-head">
        <h2>Expenses</h2>
        <span className="stamp">{expenses.length} ENTRIES</span>
        <Button size="small" onClick={openAdd}>
          <Plus size={14} /> Add expense
        </Button>
      </div>

      {expenses.length === 0 ? (
        <EmptyState
          title="No expenses yet"
          action={<Button onClick={openAdd}>Add the first expense</Button>}
        >
          Record who paid and who shared. Balances update for everyone
          instantly.
        </EmptyState>
      ) : (
        <div className="space-y-8">
          {grouped.map(([day, list]) => (
            <div key={day}>
              <div className="stamp rule-bottom mb-1 pb-2">
                {formatDate(day)}
              </div>
              <ul className="m-0 list-none p-0">
                {list.map((expense) => {
                  const payer = members.find((m) => m.id === expense.paid_by);
                  const shares = expenseShares(expense, members);
                  return (
                    <li
                      key={expense.id}
                      className="row-in rule-bottom hover:bg-paper-2 flex cursor-pointer items-start gap-3 py-3"
                      onClick={() => openEdit(expense)}
                    >
                      <Avatar
                        name={payer?.name ?? '?'}
                        colour={payer?.colour ?? '#6B665E'}
                        size={32}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold">
                            {expense.title}
                          </span>
                          <span className="tag">
                            {(() => {
                              const Icon =
                                CATEGORY_ICONS[expense.category] ?? Shapes;
                              return <Icon size={12} strokeWidth={1.75} />;
                            })()}
                            {expense.category}
                          </span>
                          {expense.is_fixed && (
                            <span className="tag tag-signal">fixed</span>
                          )}
                        </div>
                        <div className="stamp mt-1">
                          {payer?.name ?? '?'} paid ·{' '}
                          {Object.keys(shares).length} shared
                          {expense.split_type === 'exact' ? ' · exact' : ''}
                        </div>
                      </div>
                      <div className="num flex-none text-right text-sm font-semibold">
                        {formatMoney(
                          expense.amount_minor,
                          trip.currency_code,
                          trip.minor_digits,
                        )}
                      </div>
                      <Pencil size={14} className="text-muted mt-1 flex-none" />
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? 'Edit expense' : 'New expense'}
        closeButton={false}
      >
        <div className="space-y-4">
          <Field
            label="What was it for?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Dinner in Jaipur"
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label={`Amount (${trip.currency_code})`}
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
            />
            <DateField label="Date" value={date} onChange={setDate} />
          </div>
          <div>
            <span className="field-label">Category</span>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => {
                const Icon = CATEGORY_ICONS[c];
                return (
                  <Tag
                    key={c}
                    active={category === c}
                    onClick={() => setCategory(c)}
                  >
                    <Icon size={14} strokeWidth={1.75} /> {c}
                  </Tag>
                );
              })}
            </div>
          </div>
          <SelectField
            label="Paid by"
            value={paidBy}
            onChange={(e) => setPaidBy(e.target.value)}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </SelectField>
          <div>
            <span className="field-label">Split type</span>
            <div className="flex flex-wrap gap-2">
              <Tag
                active={splitType === 'equal'}
                onClick={() => setSplitType('equal')}
              >
                Equal
              </Tag>
              <Tag
                active={splitType === 'exact'}
                onClick={() => setSplitType('exact')}
              >
                Exact amounts
              </Tag>
              <Tag active={isFixed} onClick={() => setIsFixed(!isFixed)}>
                <Receipt size={11} /> Fixed / upfront
              </Tag>
            </div>
          </div>
          <div>
            <span className="field-label">Split with</span>
            <div className="space-y-2">
              {members.map((member) => {
                const participant = participants[member.id];
                if (!participant) return null;
                const joinedLate = member.join_date > date;
                const leftEarly = Boolean(
                  member.left_date && member.left_date < date,
                );
                return (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center gap-3 py-1"
                  >
                    <Tag
                      active={participant.selected}
                      onClick={() => toggleParticipant(member.id)}
                    >
                      <Avatar
                        name={member.name}
                        colour={member.colour}
                        size={18}
                      />{' '}
                      {member.name}
                    </Tag>
                    {(joinedLate || leftEarly) && (
                      <span
                        className="stamp"
                        style={{ color: 'var(--md-sys-color-error)' }}
                      >
                        {joinedLate ? 'joined later' : 'left earlier'}
                      </span>
                    )}
                    {participant.selected && splitType === 'exact' && (
                      <input
                        className="field field-compact num !w-28"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={participant.exact}
                        onChange={(e) =>
                          setParticipants((current) => ({
                            ...current,
                            [member.id]: {
                              ...current[member.id],
                              exact: e.target.value,
                            },
                          }))
                        }
                      />
                    )}
                    {participant.selected && isAdmin && (
                      <div className="w-40">
                        <SelectField
                          compact
                          label={`Override for ${member.name}`}
                          value={participant.override}
                          onChange={(e) =>
                            setParticipants((current) => ({
                              ...current,
                              [member.id]: {
                                ...current[member.id],
                                override: e.target.value as
                                  'auto' | 'include' | 'exclude',
                              },
                            }))
                          }
                        >
                          <option value="auto">auto</option>
                          <option value="include">include anyway</option>
                          <option value="exclude">exclude</option>
                        </SelectField>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            {editing && (
              <Button
                variant="outline"
                onClick={() => setConfirmDelete(true)}
                className="mr-auto"
              >
                <Trash2 size={13} /> Delete
              </Button>
            )}
            <Button variant="outline" onClick={() => setSheetOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={busy}>
              {busy ? 'Saving…' : 'Save expense'}
            </Button>
          </div>
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete expense?"
        message={
          editing
            ? `Delete “${editing.title}”? The balances and settlement update for everyone.`
            : ''
        }
        confirmLabel="Delete expense"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          void remove();
        }}
      />
    </section>
  );
}
