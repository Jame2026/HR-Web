import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import type { DayFilter } from "../components/day";
import { toYMD } from "../roomUtils";

export type MeetingView = "day" | "month" | "rooms";

export interface MeetingParams {
  view: MeetingView;
  date: string;
  filter: DayFilter;
  /** "" means all branches. */
  branch: string;
  /** null means all floors. */
  floor: number | null;
  search: string;
}

const oneOf = <T extends string>(value: string | null, allowed: readonly T[]): T =>
  allowed.includes(value as T) ? (value as T) : allowed[0];

const isDate = (value: string | null): value is string =>
  !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && toYMD(new Date(`${value}T00:00:00`)) === value;

/** Page state kept in the URL, so refresh and Back work. Invalid values fall back to the defaults. */
export function useMeetingRoomsParams() {
  const [search, setSearch] = useSearchParams();
  const date = search.get("date");
  const floor = search.get("floor");

  const params: MeetingParams = {
    view: oneOf<MeetingView>(search.get("view"), ["day", "month", "rooms"]),
    date: isDate(date) ? date : toYMD(new Date()),
    filter: oneOf<DayFilter>(search.get("filter"), ["all", "mine", "pending"]),
    branch: search.get("branch") ?? "",
    floor: floor && /^-?\d+$/.test(floor) ? Number(floor) : null,
    search: search.get("search") ?? "",
  };

  const setParams = useCallback((patch: Partial<MeetingParams>) => {
    setSearch((current) => {
      const next = new URLSearchParams(current);
      Object.entries(patch).forEach(([key, value]) => {
        if (value === null || value === "") next.delete(key);
        else next.set(key, String(value));
      });
      return next;
    }, { replace: Object.keys(patch).join() === "search" }); // typing must not flood history
  }, [setSearch]);

  return { params, setParams };
}
