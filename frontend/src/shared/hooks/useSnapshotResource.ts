import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useAuth, usePermissions } from "@/features/auth";
import { dropSnapshot, readSnapshot, snapshotKey, snapshotWriter } from "@/shared/lib/snapshotCache";

interface Options<T> {
  name: string;
  /** Everything besides user and role that changes what the server returns. */
  scope?: string | null;
  /** `complete: false` marks a partial result: shown only when there is nothing else, never cached. */
  fetcher: (signal: AbortSignal) => Promise<{ data: T; complete: boolean }>;
  /** Called only when a request fails and there is no data to keep showing. */
  onError?: (error: unknown) => void;
}

/** Stale-while-revalidate loading: shows the last snapshot at once and refreshes silently. */
export function useSnapshotResource<T>({ name, scope, fetcher, onError }: Options<T>) {
  const { user } = useAuth();
  const { role } = usePermissions();
  const key = snapshotKey(name, user?.id, role?.id, scope);
  const [state, setState] = useState<{ key: string; data?: T }>();
  const data = state?.key === key && state.data !== undefined ? state.data : readSnapshot<T>(key);
  const loading = data === undefined && state?.key !== key;

  const latest = useRef({ key, data, fetcher, onError });
  useLayoutEffect(() => {
    latest.current = { key, data, fetcher, onError };
  });
  const requestId = useRef(0);
  const controller = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    requestId.current += 1;
    controller.current?.abort();
  }, []);

  const reload = useCallback(async () => {
    cancel();
    const id = requestId.current;
    const { key, data: previous, fetcher } = latest.current;
    controller.current = new AbortController();
    const save = snapshotWriter(key);
    if (previous !== undefined) setState({ key, data: previous });
    try {
      const result = await fetcher(controller.current.signal);
      if (id !== requestId.current) return;
      if (result.complete) save(result.data);
      else if (previous !== undefined) return;
      setState({ key, data: result.data });
    } catch (error) {
      if (id !== requestId.current || previous !== undefined) return;
      setState({ key });
      latest.current.onError?.(error);
    }
  }, [cancel]);

  useEffect(() => {
    void reload();
    return cancel;
  }, [key, reload, cancel]);

  /** Local edit: drops the snapshot and any in-flight response so neither can undo it. */
  const setData = useCallback((update: (current: T) => T) => {
    cancel();
    dropSnapshot(key);
    setState((current) =>
      current?.key === key && current.data !== undefined ? { key, data: update(current.data) } : current);
  }, [key, cancel]);

  return { data, loading, reload, setData };
}
