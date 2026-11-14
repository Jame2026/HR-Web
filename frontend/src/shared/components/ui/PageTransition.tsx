import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useEntranceAnimation } from '@/hooks/useEntranceAnimation';

export function PageTransition({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  const tab = new URLSearchParams(search).get('tab') ?? '';
  const ref = useEntranceAnimation(`${pathname}:${tab}`);
  return <div ref={ref} className="min-w-0 w-full">{children}</div>;
}
