import { useEffect, useState } from "react";
import { todayYMD } from "@/lib/date";
import { asResult } from "@/shared/api/recordLookups";
import { ownAttendance } from "@/features/self-service/api/selfServiceApi";

const POLL_MS = 30_000;
const MOBILE_QUERY = "(max-width: 767px)";

export type TodayPunchState = "unknown" | "not-checked-in" | "checked-in" | "checked-out";

/**
 * Today's punch state for the mobile dock, which shows Check In, Check Out or
 * a completed day instead of the Home tab. A failed lookup reports "unknown"
 * so the dock keeps its previous label rather than guessing.
 *
 * The dock is a mobile-only surface, so the lookup stays idle on desktop and
 * re-runs on navigation and every 30s (a punch happens on the presence screen
 * without a route change).
 */
export function useTodayPunchState(
  employeeId: string | undefined,
  refreshKey: string,
): TodayPunchState {
  const [state, setState] = useState<TodayPunchState>("unknown");
  const isMobile = useIsMobile();

  useEffect(() => {
    if (!isMobile || !employeeId) {
      setState("unknown");
      return;
    }

    let cancelled = false;
    const today = todayYMD();

    const load = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const { data } = await asResult(ownAttendance(today, today));
        if (cancelled) return;
        const record = data?.[0];
        if (!record?.clock_in) setState("not-checked-in");
        else if (!record.clock_out) setState("checked-in");
        else setState("checked-out");
      } catch {
        // Keep the previous state rather than claiming a punch that may not exist.
      }
    };

    void load();
    const timer = window.setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [employeeId, isMobile, refreshKey]);

  return state;
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.matchMedia(MOBILE_QUERY).matches
  );

  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY);
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return isMobile;
}
