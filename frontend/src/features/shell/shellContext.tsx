import { useCallback, useEffect, useReducer, useRef, type ReactNode } from 'react';
import { api } from '@/shared/lib/apiClient';
import type {
  GlobalBootstrapResponse,
  DeltaSyncResponse,
  EmployeeSummary,
  AnnouncementItem,
  NotificationItem,
  ShellState,
} from './types';
import { ShellContext, type ShellContextValue } from './shell-context';
import { loadShellFromIDB, saveShellToIDB } from './shellIDB';

const SYNC_INTERVAL_MS = 15_000;

type ShellAction =
  | { type: 'init/start' }
  | { type: 'init/success'; payload: GlobalBootstrapResponse }
  | { type: 'init/error'; error: string }
  | { type: 'delta/apply'; payload: DeltaSyncResponse }
  | { type: 'reset' };

const emptyShell: GlobalBootstrapResponse = {
  profile: { id: '', email: null, name: null, role: 'STAFF', permissions: [] },
  reference: {},
  organization: { departments: [], branches: [] },
  holidays: [],
  settings: {},
  employeeDirectory: [],
  announcements: [],
  notifications: [],
  unreadNotificationsCount: 0,
  syncCursor: '',
};

function shellReducer(state: ShellState, action: ShellAction): ShellState {
  switch (action.type) {
    case 'init/start':
      return { ...state, loading: true, error: null };
    case 'init/success':
      return { ...action.payload, initialized: true, loading: false, error: null };
    case 'init/error':
      return { ...state, initialized: true, loading: false, error: action.error };
    case 'delta/apply': {
      const { changes, unreadNotificationsCount, syncCursor } = action.payload;
      return {
        ...state,
        employeeDirectory: mergeById(state.employeeDirectory, changes.employees, (e) => e.deletedAt),
        announcements: mergeById(state.announcements, changes.announcements, (a) => a.deletedAt),
        notifications: mergeById(state.notifications, changes.notifications),
        unreadNotificationsCount,
        syncCursor,
      };
    }
    case 'reset':
      return { ...emptyShell, initialized: false, loading: false, error: null };
    default:
      return state;
  }
}

function mergeById<T extends { id: string }>(
  existing: T[],
  changes: T[],
  isDeleted?: (item: T) => string | null | undefined | boolean
): T[] {
  const map = new Map(existing.map((item) => [item.id, item]));
  for (const item of changes) {
    if (isDeleted?.(item)) {
      map.delete(item.id);
    } else {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

interface ShellProviderProps {
  children: ReactNode;
}

export function ShellProvider({ children }: ShellProviderProps) {
  const [state, dispatch] = useReducer(shellReducer, {
    ...emptyShell,
    initialized: false,
    loading: false,
    error: null,
  });

  const bootstrapOnce = useRef(false);

  const bootstrap = useCallback(async () => {
    if (bootstrapOnce.current) return;
    bootstrapOnce.current = true;

    dispatch({ type: 'init/start' });

    const cached = await loadShellFromIDB();
    if (cached) {
      dispatch({ type: 'init/success', payload: cached });
    }

    try {
      const fresh = await api.get<GlobalBootstrapResponse>('/shell/bootstrap');
      dispatch({ type: 'init/success', payload: fresh });
      await saveShellToIDB(fresh);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load shell';
      if (!cached) {
        dispatch({ type: 'init/error', error: message });
      }
    }
  }, []);

  // Latest-state ref so the sync callback stays referentially stable while still
  // persisting the newest shell snapshot (avoids re-subscribing the interval on
  // every delta and silences the exhaustive-deps warning without re-running the
  // 15s timer 8× per sync).
  const stateRef = useRef(state);
  stateRef.current = state;

  const runDeltaSync = useCallback(async () => {
    const latest = stateRef.current;
    if (!latest.syncCursor || document.visibilityState !== 'visible') return;
    try {
      const res = await api.get<DeltaSyncResponse | undefined>(
        `/shell/sync?since=${encodeURIComponent(latest.syncCursor)}`,
        undefined,
        true
      );
      if (!res) return; // 304 Not Modified — nothing changed.
      dispatch({ type: 'delta/apply', payload: res });
      await saveShellToIDB({
        profile: latest.profile,
        reference: latest.reference,
        organization: latest.organization,
        holidays: latest.holidays,
        settings: latest.settings,
        employeeDirectory: mergeById(
          latest.employeeDirectory,
          res.changes.employees,
          (e) => e.deletedAt
        ),
        announcements: mergeById(
          latest.announcements,
          res.changes.announcements,
          (a) => a.deletedAt
        ),
        notifications: mergeById(latest.notifications, res.changes.notifications),
        unreadNotificationsCount: res.unreadNotificationsCount,
        syncCursor: res.syncCursor,
      });
    } catch {
      // Best-effort background sync; failures are silent.
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (!state.syncCursor) return;

    const intervalId = setInterval(runDeltaSync, SYNC_INTERVAL_MS);
    window.addEventListener('focus', runDeltaSync);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', runDeltaSync);
    };
  }, [state.syncCursor, runDeltaSync]);

  const refresh = useCallback(async () => {
    bootstrapOnce.current = false;
    await bootstrap();
  }, [bootstrap]);

  const value: ShellContextValue = { ...state, refresh };

  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
}
