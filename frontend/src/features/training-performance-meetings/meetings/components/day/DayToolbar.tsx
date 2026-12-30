import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useUiText } from "@/hooks/useUiText";
import { getUiLocale } from "@/i18n/locale";
import { toYMD } from "../../roomUtils";
import { zonedNow, type DayFilter } from "./dayLayout";

export interface DayToolbarProps {
  date: string;
  onDate: (date: string) => void;
  /** Company time zone, so "Today" agrees with the timeline. */
  timezone: string;
  filter: DayFilter;
  onFilter: (filter: DayFilter) => void;
  pendingCount: number;
  /** Branch id; "" means all branches. */
  branch: string;
  onBranch: (branch: string) => void;
  branches: { id: string; name: string }[];
  /** null means all floors. */
  floor: number | null;
  onFloor: (floor: number | null) => void;
  floors: number[];
  search: string;
  onSearch: (search: string) => void;
}

const control = "h-9 rounded-full border border-[#DDE1EC] bg-white px-3 text-sm text-[#161B2E]";

export function DayToolbar(props: Readonly<DayToolbarProps>) {
  const $ui = useUiText();
  const [y, m, d] = props.date.split("-").map(Number);
  const shift = (days: number) => props.onDate(toYMD(new Date(y, m - 1, d + days)));
  const fullDate = new Date(y, m - 1, d).toLocaleDateString(getUiLocale("en-US"), {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
  const pills: [DayFilter, string][] = [
    ["all", $ui("All bookings")],
    ["mine", $ui("My bookings")],
    ["pending", `${$ui("Waiting for approval")} ${props.pendingCount}`],
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={control} aria-label={$ui("Previous day")} onClick={() => shift(-1)}>
          <ChevronLeft aria-hidden className="h-4 w-4" />
        </button>
        <button type="button" className={control} aria-label={$ui("Next day")} onClick={() => shift(1)}>
          <ChevronRight aria-hidden className="h-4 w-4" />
        </button>
        <button type="button" className={control} onClick={() => props.onDate(zonedNow(props.timezone).date)}>{$ui("Today")}</button>
        <h2 className="ml-1 text-base font-semibold text-[#161B2E]">{fullDate}</h2>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {pills.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={props.filter === value}
            onClick={() => props.onFilter(value)}
            className={props.filter === value ? "h-9 rounded-full bg-[#161B2E] px-4 text-sm text-white" : control}
          >
            {label}
          </button>
        ))}
        <select className={`${control} sm:ml-auto`} aria-label={$ui("Branch")} value={props.branch} onChange={(e) => props.onBranch(e.target.value)}>
          <option value="">{$ui("All branches")}</option>
          {props.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <select
          className={control}
          aria-label={$ui("Floor")}
          value={props.floor ?? ""}
          onChange={(e) => props.onFloor(e.target.value === "" ? null : Number(e.target.value))}
        >
          <option value="">{$ui("All floors")}</option>
          {props.floors.map((f) => <option key={f} value={f}>{$ui("Floor {{floor}}", { floor: f })}</option>)}
        </select>
        <label className={`${control} flex items-center gap-2`}>
          <Search aria-hidden className="h-4 w-4 text-[#5A627A]" />
          <input
            type="search"
            value={props.search}
            onChange={(e) => props.onSearch(e.target.value)}
            placeholder={$ui("Search booking, room or host")}
            aria-label={$ui("Search booking, room or host")}
            className="w-52 bg-transparent outline-none"
          />
        </label>
      </div>
    </div>
  );
}
