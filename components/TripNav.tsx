'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  CircleCheck,
  Home,
  Receipt,
  Route as RouteIcon,
  Wallet,
} from 'lucide-react';

export type TripTab = 'route' | 'expenses' | 'balances' | 'settle';

const ITEMS = [
  { key: 'route' as const, label: 'Route', icon: RouteIcon },
  { key: 'expenses' as const, label: 'Expenses', icon: Receipt },
  { key: 'balances' as const, label: 'Balances', icon: Wallet },
  { key: 'settle' as const, label: 'Settle', icon: CircleCheck },
];

export function TripNav({
  active,
  onChange,
  onHome,
}: {
  active: TripTab;
  onChange: (tab: TripTab) => void;
  onHome: () => void;
}) {
  const router = useRouter();
  useEffect(() => {
    router.prefetch('/');
  }, [router]);

  return (
    <nav className="nav-pill trip-pill" aria-label="Trip sections">
      <button
        type="button"
        className="nav-pill-btn"
        onClick={onHome}
        aria-label="Dashboard"
        title="Dashboard"
      >
        <Home size={20} strokeWidth={1.75} />
      </button>
      {ITEMS.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          type="button"
          className="nav-pill-btn"
          data-active={active === key}
          onClick={() => onChange(key)}
          aria-label={label}
          title={label}
        >
          <Icon size={20} strokeWidth={1.75} />
        </button>
      ))}
    </nav>
  );
}
