'use client';

import type { ReactNode } from 'react';
import { SWRConfig } from 'swr';

export function SWRProvider({ children }: { children: ReactNode }) {
  return (
    <SWRConfig
      value={{
        // Reuse cached data during client-side navigation. Live freshness is
        // handled by the deliberate refreshInterval on each hook.
        revalidateIfStale: false,
        revalidateOnFocus: false,
        revalidateOnReconnect: false,
        keepPreviousData: true,
        dedupingInterval: 60_000,
        errorRetryCount: 2,
      }}
    >
      {children}
    </SWRConfig>
  );
}
