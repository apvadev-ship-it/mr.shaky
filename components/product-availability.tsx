'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';

type AvailabilityContextValue = {
  soldOutIds: ReadonlySet<string>;
  refreshAvailability: () => Promise<void>;
};

const AvailabilityContext = createContext<AvailabilityContextValue>({
  soldOutIds: new Set<string>(),
  refreshAvailability: async () => {},
});

export function ProductAvailabilityProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [soldOutIds, setSoldOutIds] = useState<Set<string>>(new Set());
  const refreshAvailability = useCallback(async () => {
    const response = await fetch('/api/catalog/availability', { cache: 'no-store' });
    if (!response.ok) return;
    const data = await response.json() as { soldOutIds?: string[] };
    setSoldOutIds(new Set(data.soldOutIds ?? []));
  }, []);

  useEffect(() => {
    if (pathname.startsWith('/admin')) return;
    let stopped = false;
    const refresh = async () => { if (!stopped) await refreshAvailability().catch(() => {}); };
    void refresh();
    const timer = window.setInterval(refresh, 60_000);
    const onFocus = () => { void refresh(); };
    window.addEventListener('focus', onFocus);
    return () => { stopped = true; window.clearInterval(timer); window.removeEventListener('focus', onFocus); };
  }, [pathname, refreshAvailability]);

  const value = useMemo(() => ({ soldOutIds, refreshAvailability }), [soldOutIds, refreshAvailability]);
  return <AvailabilityContext.Provider value={value}>{children}</AvailabilityContext.Provider>;
}

export function useProductAvailability() {
  return useContext(AvailabilityContext);
}
