'use client';

import Link from 'next/link';
import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[tripsplit] unhandled UI error', error);
  }, [error]);

  return (
    <main className="gate-shell">
      <div className="m3-card !min-h-0 !p-6 !w-[min(420px,100%)]">
        <div className="stamp">SOMETHING WENT WRONG</div>
        <h1 className="display text-3xl mt-2 mb-3">This screen couldn&apos;t load</h1>
        <p className="text-sm text-muted mb-6">
          Your trips are safe. Try again, or return to the dashboard.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={reset}>Try again</button>
          <Link href="/" className="btn btn-outline">Dashboard</Link>
        </div>
      </div>
    </main>
  );
}
