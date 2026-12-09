'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CalendarDays,
  Compass,
  KeyRound,
  LogOut,
  Pencil,
  ShieldCheck,
  Receipt,
  Wallet,
} from 'lucide-react';
import {
  api,
  clearLocalIdentity,
  forgetTrip,
  getLastName,
  getSavedTrips,
  getSession,
  restoreMemberships,
  setAccount,
  setLastName,
  useAccount,
  type SavedTrip,
} from '@/lib/client';
import { formatDate, formatMoney } from '@/lib/format';
import { computeBalances } from '@/lib/balances';
import type { TripSnapshot } from '@/lib/types';
import { DotMatrixText } from '@/components/DotMatrixText';
import { PasswordField } from '@/components/PasswordField';
import { ThemeToggle } from '@/components/ThemeToggle';
import {
  Button,
  ConfirmDialog,
  Field,
  Sheet,
  Skeleton,
  ToastProvider,
  useToast,
} from '@/components/ui';

type TripStat = {
  id: string;
  code: string;
  name: string;
  role: string;
  netMinor: number;
  paidMinor: number;
  expensesAdded: number;
  currency: string;
  digits: number;
  joinedAt: string;
};

function ProfileInner() {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [draftName, setDraftName] = useState('');
  const [editing, setEditing] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<TripStat[]>([]);
  const [memberSince, setMemberSince] = useState<string | null>(null);

  const { data: me, error: accountError } = useAccount();

  useEffect(() => {
    if (!getSession()) router.replace('/login');
  }, [router]);

  useEffect(() => {
    if (accountError) {
      clearLocalIdentity();
      router.replace('/login');
      return;
    }
    if (!me) return;
    let cancelled = false;

    setAccount(me.account);
    setUsername(me.account.username);
    setLastName(me.account.name);
    restoreMemberships(me.memberships);
    setName(me.account.name);
    setDraftName(me.account.name);

    (async () => {
      const entries: SavedTrip[] = getSavedTrips();
      const results = await Promise.all(
        entries.map(async (entry) => {
          try {
            const snapshot = await api<TripSnapshot>(
              `/api/trips/${entry.id}`,
              {},
              entry.id,
            );
            const balance = computeBalances(
              snapshot.expenses,
              snapshot.members,
            ).find((item) => item.memberId === entry.memberId);
            const member = snapshot.members.find(
              (item) => item.id === entry.memberId,
            );
            return {
              id: entry.id,
              code: entry.code,
              name: snapshot.trip.name,
              role: member?.role ?? 'member',
              netMinor: balance?.netMinor ?? 0,
              paidMinor: balance?.paidMinor ?? 0,
              expensesAdded: snapshot.expenses.filter(
                (expense) => expense.created_by === entry.memberId,
              ).length,
              currency: snapshot.trip.currency_code,
              digits: snapshot.trip.minor_digits,
              joinedAt: member?.joined_at ?? '',
            } as TripStat;
          } catch {
            forgetTrip(entry.id);
            return null;
          }
        }),
      );
      if (cancelled) return;
      const valid = results.filter((item): item is TripStat => item !== null);
      setStats(valid);
      const dates = valid
        .map((item) => item.joinedAt)
        .filter(Boolean)
        .sort();
      setMemberSince(dates[0] ?? null);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [me, accountError, router]);

  const logout = () => {
    clearLocalIdentity();
    router.push('/');
    router.refresh();
  };

  const saveName = () => {
    if (!draftName.trim()) return toast('Enter a name', 'error');
    setLastName(draftName);
    setName(draftName.trim());
    setEditing(false);
    toast('Name updated');
  };

  const changePassword = async () => {
    if (!currentPassword) return toast('Enter your current password', 'error');
    if (newPassword.length < 6)
      return toast('New password needs at least 6 characters', 'error');
    if (newPassword !== confirmPassword)
      return toast('New passwords do not match', 'error');
    setSavingPassword(true);
    try {
      await api('/api/accounts/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setChangingPassword(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      clearLocalIdentity();
      toast('Password changed — please log in again');
      router.replace('/login?next=/profile');
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const totalsByCurrency = (key: 'paidMinor' | 'netMinor') => {
    const map = new Map<string, { minor: number; digits: number }>();
    for (const stat of stats) {
      const current = map.get(stat.currency) ?? {
        minor: 0,
        digits: stat.digits,
      };
      current.minor += stat[key];
      map.set(stat.currency, current);
    }
    return Array.from(map.entries()).map(([currency, value]) =>
      formatMoney(value.minor, currency, value.digits),
    );
  };

  const expensesAdded = stats.reduce(
    (sum, stat) => sum + stat.expensesAdded,
    0,
  );
  const adminTrips = stats.filter((stat) => stat.role === 'admin').length;

  return (
    <>
      <main className="mx-auto max-w-4xl px-5 py-12 sm:py-16">
        <div className="mb-10 flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="tag">
            <ArrowLeft size={14} /> Dashboard
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="icon-action"
              onClick={() => setConfirmLogout(true)}
              aria-label="Log out"
              title="Log out"
            >
              <LogOut size={20} strokeWidth={1.75} />
            </button>
            <ThemeToggle />
          </div>
        </div>

        <div className="rule-bottom pb-8">
          <div className="flex flex-wrap items-center gap-4">
            <div className="min-w-0 flex-1">
              <div className="stamp">PROFILE</div>
              <div className="mt-2">
                <DotMatrixText text={name || '?'} size={40} />
              </div>
              {username && (
                <div className="text-muted mt-2 text-sm">@{username}</div>
              )}
            </div>
            <button
              type="button"
              className="btn btn-outline btn-icon"
              onClick={() => {
                setDraftName(name);
                setEditing(true);
              }}
              aria-label="Edit name"
              title="Edit name"
            >
              <Pencil size={16} strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <section className="pt-10">
          <div className="section-head">
            <ChartIcon />
            <h2>Overview</h2>
          </div>
          {loading ? (
            <div className="space-y-4">
              <Skeleton height={300} />
              <Skeleton height={120} />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="m3-card !min-h-[300px] !p-5">
                <OverviewRow
                  icon={<Compass size={18} strokeWidth={1.75} />}
                  label="Trips"
                  value={String(stats.length)}
                />
                <OverviewRow
                  icon={<Receipt size={18} strokeWidth={1.75} />}
                  label="Expenses added"
                  value={String(expensesAdded)}
                />
                <OverviewRow
                  icon={<ShieldCheck size={18} strokeWidth={1.75} />}
                  label="Admin on"
                  value={String(adminTrips)}
                />
                <OverviewRow
                  icon={<CalendarDays size={18} strokeWidth={1.75} />}
                  label="Member since"
                  value={memberSince ? formatDate(memberSince) : '—'}
                />
              </div>
              <div className="m3-card !min-h-[120px] !p-5">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <div className="stamp">Total paid</div>
                    <div className="num mt-2 text-2xl break-words">
                      {totalsByCurrency('paidMinor').join(' · ') || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="stamp">Net position</div>
                    <div className="num mt-2 text-2xl break-words">
                      {totalsByCurrency('netMinor').join(' · ') || '—'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="pt-10">
          <div className="section-head">
            <Compass size={18} strokeWidth={1.75} />
            <h2>Trip history</h2>
          </div>
          {stats.length === 0 ? (
            <div className="rule-bottom text-muted pb-6 text-sm">
              No trips yet. Create or join one from the dashboard.
            </div>
          ) : (
            <ul className="m-0 list-none space-y-4 p-0">
              {stats.map((stat) => (
                <li key={stat.id} className="m3-card trip-row !p-4">
                  <span
                    className="flex h-10 w-10 flex-none items-center justify-center rounded-full"
                    style={{
                      background: 'var(--md-sys-color-secondary-container)',
                      color: 'var(--md-sys-color-on-secondary-container)',
                    }}
                  >
                    <Compass size={18} strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{stat.name}</div>
                    <div className="stamp mt-1 truncate">
                      {stat.code} · {stat.expensesAdded} expenses added
                    </div>
                  </div>
                  <span className="tag">{stat.role}</span>
                  <span className="num text-sm">
                    {formatMoney(stat.netMinor, stat.currency, stat.digits)}
                  </span>
                  <Button
                    size="small"
                    onClick={() => router.push(`/trips/${stat.code}`)}
                  >
                    Open
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex justify-end pt-10">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setCurrentPassword('');
              setNewPassword('');
              setConfirmPassword('');
              setChangingPassword(true);
            }}
          >
            <KeyRound size={16} strokeWidth={1.75} /> Change password
          </button>
        </div>
      </main>

      <ConfirmDialog
        open={confirmLogout}
        title="Log out?"
        message="Your name and saved trip access will be removed from this device. You can join again with an invite link."
        confirmLabel="Log out"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          logout();
        }}
      />

      <Sheet
        open={changingPassword}
        onClose={() => setChangingPassword(false)}
        title="Change password"
      >
        <div className="space-y-5">
          <PasswordField
            label="Current password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
          <PasswordField
            label="New password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            hint="At least 6 characters"
          />
          <PasswordField
            label="Confirm new password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setChangingPassword(false)}
            >
              Cancel
            </Button>
            <Button onClick={changePassword} disabled={savingPassword}>
              {savingPassword ? 'Saving…' : 'Update password'}
            </Button>
          </div>
        </div>
      </Sheet>

      <Sheet open={editing} onClose={() => setEditing(false)} title="Edit name">
        <div className="space-y-5">
          <Field
            label="Your name"
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button onClick={saveName}>Save</Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}

function ChartIcon() {
  return <Wallet size={18} strokeWidth={1.75} />;
}

function OverviewRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="overview-row flex items-center gap-3 py-3">
      <span style={{ color: 'var(--md-sys-color-primary)' }}>{icon}</span>
      <span className="text-muted flex-1 text-sm">{label}</span>
      <span className="num text-base font-medium">{value}</span>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <ToastProvider>
      <ProfileInner />
    </ToastProvider>
  );
}
