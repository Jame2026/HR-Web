import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { MissionRecord } from "../types";
import { describeOutsideWorkRecord } from "./outsideWorkRecordView";
import { OutsideWorkStatusBadge } from "./OutsideWorkStatusBadge";

interface OutsideWorkRecordCardProps {
  record: MissionRecord;
  onSelectRecord: (record: MissionRecord) => void;
}

export function OutsideWorkRecordCard({ record, onSelectRecord }: Readonly<OutsideWorkRecordCardProps>) {
  const $ui = useAppUiText();
  const view = describeOutsideWorkRecord(record);

  return (
    <li className="rounded-xl border border-border bg-white shadow-2xs dark:bg-card">
      <button
        type="button"
        onClick={() => onSelectRecord(record)}
        aria-label={`${view.empName} - ${view.date}`}
        className="w-full cursor-pointer rounded-xl p-4 text-left transition-colors hover:bg-accent/40 active:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <span className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-200 text-xs font-bold text-foreground ring-1 ring-black/5 dark:bg-slate-700 dark:ring-white/10">
            {view.avatarUrl ? (
              <img src={view.avatarUrl} alt={view.empName} loading="lazy" decoding="async" className="size-full object-cover" />
            ) : (
              <span>{view.initials}</span>
            )}
          </span>
          <span className="min-w-0 flex-1 block">
            <span className="block truncate text-sm font-semibold text-foreground">{view.empName}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {[view.empCode, view.position].filter((part) => part && part !== "—").join(" · ") || "—"}
            </span>
          </span>
          <OutsideWorkStatusBadge status={view.status} />
        </span>

        <span className="mt-3 block text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{view.date}</span>
          {view.weekday && <span> · {view.weekday}</span>}
        </span>

        <span className="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-muted/60 px-3 py-2.5">
          <span className="min-w-0 block">
            <span className="block text-[11px] text-muted-foreground">{$ui("Check-in")}</span>
            <span className="block truncate text-sm font-medium text-foreground tabular-nums">{view.checkInTime}</span>
          </span>
          <span className="min-w-0 block">
            <span className="block text-[11px] text-muted-foreground">{$ui("Check-out")}</span>
            <span className="block truncate text-sm font-medium text-foreground tabular-nums">{view.checkOutTime}</span>
          </span>
          <span className="min-w-0 block">
            <span className="block text-[11px] text-muted-foreground">{$ui("Duration")}</span>
            <span className="block truncate text-sm font-medium text-foreground tabular-nums">{view.duration}</span>
          </span>
        </span>
      </button>
    </li>
  );
}
