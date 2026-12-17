import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { MissionRecord } from "../types";
import { describeOutsideWorkRecord } from "./outsideWorkRecordView";
import { OutsideWorkStatusBadge } from "./OutsideWorkStatusBadge";

interface OutsideWorkRecordCardProps {
  record: MissionRecord;
  onSelectRecord: (record: MissionRecord) => void;
  onCheckOut?: (record: MissionRecord) => void;
  onDeleteRecord?: (record: MissionRecord) => void;
  canManage?: boolean;
}

export function OutsideWorkRecordCard({
  record,
  onSelectRecord,
  onCheckOut,
  onDeleteRecord,
  canManage,
}: OutsideWorkRecordCardProps) {
  const $ui = useAppUiText();
  const view = describeOutsideWorkRecord(record);
  const canCheckOut = view.isCheckedIn && Boolean(onCheckOut);
  const canDelete = Boolean(canManage && onDeleteRecord);

  return (
    <li className="rounded-xl border border-border bg-white p-4 shadow-2xs dark:bg-card">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-200 text-xs font-bold text-foreground ring-1 ring-black/5 dark:bg-slate-700 dark:ring-white/10">
          {view.avatarUrl ? (
            <img src={view.avatarUrl} alt={view.empName} loading="lazy" decoding="async" className="size-full object-cover" />
          ) : (
            <span>{view.initials}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{view.empName}</p>
          <p className="truncate text-xs text-muted-foreground">
            {[view.empCode, view.position].filter((part) => part && part !== "—").join(" · ") || "—"}
          </p>
        </div>
        <OutsideWorkStatusBadge status={view.status} />
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{view.date}</span>
        {view.weekday && <span> · {view.weekday}</span>}
      </p>

      <dl className="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-muted/60 px-3 py-2.5">
        <div className="min-w-0">
          <dt className="text-[11px] text-muted-foreground">{$ui("Check-in")}</dt>
          <dd className="truncate text-sm font-medium text-foreground tabular-nums">{view.checkInTime}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] text-muted-foreground">{$ui("Check-out")}</dt>
          <dd className="truncate text-sm font-medium text-foreground tabular-nums">{view.checkOutTime}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] text-muted-foreground">{$ui("Duration")}</dt>
          <dd className="truncate text-sm font-medium text-foreground tabular-nums">{view.duration}</dd>
        </div>
      </dl>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onSelectRecord(record)}
          className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-semibold text-foreground transition-colors hover:bg-accent dark:bg-card"
        >
          <i aria-hidden="true" className="ri-eye-line text-sm" />
          {$ui("View")}
        </button>
        {canCheckOut && (
          <button
            type="button"
            onClick={() => onCheckOut?.(record)}
            className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#0284c7] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#0369a1]"
          >
            <i aria-hidden="true" className="ri-logout-circle-r-line text-sm" />
            {$ui("Check Out")}
          </button>
        )}
        {canDelete && (
          <button
            type="button"
            onClick={() => onDeleteRecord?.(record)}
            aria-label={$ui("Delete this record")}
            title={$ui("Delete this record")}
            className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-rose-200 text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/30"
          >
            <i aria-hidden="true" className="ri-delete-bin-line text-base" />
          </button>
        )}
      </div>
    </li>
  );
}
