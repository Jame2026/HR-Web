/**
 * In-memory snapshots of page data for stale-while-revalidate.
 * Never persisted: a reload or sign-out discards everything.
 */
import { getStoredSession, subscribeSession } from "@/lib/session";

export const SNAPSHOT_MAX_AGE_MS = 5 * 60_000;

const snapshots = new Map<string, { data: unknown; savedAt: number }>();
let generation = 0;

export function snapshotKey(name: string, userId?: string, role?: string | number, scope?: string | null): string {
  return JSON.stringify([name, userId ?? null, role ?? null, scope ?? null]);
}

export function readSnapshot<T>(key: string): T | undefined {
  const entry = snapshots.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.savedAt <= SNAPSHOT_MAX_AGE_MS) return entry.data as T;
  snapshots.delete(key);
  return undefined;
}

/** Call before requesting; the returned writer does nothing if the cache was cleared meanwhile. */
export function snapshotWriter(key: string): (data: unknown) => void {
  const startedIn = generation;
  return (data) => {
    if (startedIn === generation) snapshots.set(key, { data, savedAt: Date.now() });
  };
}

export function dropSnapshot(key: string): void {
  snapshots.delete(key);
}

function clearSnapshots(): void {
  generation += 1;
  snapshots.clear();
}

// A token refresh also notifies subscribers, so only a signed-out session clears.
subscribeSession(() => {
  if (!getStoredSession()) clearSnapshots();
});

// Another tab may have signed out or switched accounts.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === null || event.key === "access_token") clearSnapshots();
  });
}
