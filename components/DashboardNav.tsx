'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Home, Link2, Plus, UserRound, X } from 'lucide-react';

export function DashboardNav({
  onCreate,
  onJoin,
  onProfile,
}: {
  onCreate: () => void;
  onJoin: () => void;
  onProfile: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const router = useRouter();
  const pillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    router.prefetch('/');
  }, [router]);

  useEffect(() => {
    if (!expanded) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!pillRef.current?.contains(event.target as Node)) setExpanded(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [expanded]);

  const goHome = () => {
    setExpanded(false);
    router.push('/');
    setTimeout(
      () =>
        document
          .getElementById('your-trips')
          ?.scrollIntoView({ behavior: 'smooth' }),
      60,
    );
  };

  return (
    <div className="dashboard-nav" ref={pillRef}>
      <div
        className={`nav-expand ${expanded ? 'nav-expand-open' : ''}`}
        aria-hidden={!expanded}
      >
        <button
          type="button"
          className="nav-expand-item"
          tabIndex={expanded ? 0 : -1}
          onClick={() => {
            setExpanded(false);
            onCreate();
          }}
        >
          <Plus size={18} strokeWidth={1.75} />
          Create trip
        </button>
        <button
          type="button"
          className="nav-expand-item"
          tabIndex={expanded ? 0 : -1}
          onClick={() => {
            setExpanded(false);
            onJoin();
          }}
        >
          <Link2 size={18} strokeWidth={1.75} />
          Join by code
        </button>
      </div>

      <nav className="nav-pill" aria-label="Dashboard navigation">
        <button
          type="button"
          className="nav-pill-btn"
          onClick={goHome}
          aria-label="Home"
          title="Home"
        >
          <Home size={20} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          className="nav-pill-btn nav-pill-add"
          onClick={() => setExpanded((current) => !current)}
          aria-label={expanded ? 'Close actions' : 'Open actions'}
          aria-expanded={expanded}
          title="Create or join"
        >
          {expanded ? (
            <X size={22} strokeWidth={1.75} />
          ) : (
            <Plus size={22} strokeWidth={1.75} />
          )}
        </button>
        <button
          type="button"
          className="nav-pill-btn"
          onClick={() => {
            setExpanded(false);
            onProfile();
          }}
          aria-label="Profile"
          title="Change name"
        >
          <UserRound size={20} strokeWidth={1.75} />
        </button>
      </nav>
    </div>
  );
}
