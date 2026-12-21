import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useScrollLock } from "@/hooks/useScrollLock";
import React, { useEffect, useMemo, useRef } from "react";
import type { OutsideWorkDetailViewProps } from "../types";
import { formatTime, formatDuration, getWorkType, extractAllMedia } from "../utils";
import { formatRequestedOn, formatWeekdayDMY } from "@/features/missions/utils/missionDateUtils";
import { OutsideWorkEmployeeCard } from "./OutsideWorkEmployeeCard";
import { DetailLocationCard } from "./DetailLocationCard";
import { DetailMediaCard } from "./DetailMediaCard";

function locationText(address?: string | null, lat?: number | null, lng?: number | null): string {
  if (address?.trim()) return address.trim();
  if (lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)) return `${lat}, ${lng}`;
  return "—";
}

/**
 * Full-page Working Outside detail, laid out like View Mission Detail:
 * header + Back, Employee Info card, then a label/value info list.
 */
export function OutsideWorkDetailView({
  record,
  onBack,
  onOpenLightbox,
}: OutsideWorkDetailViewProps) {
  const $ui = useAppUiText();
  const containerRef = useRef<HTMLDivElement>(null);

  // Lock the page behind this full-page detail so only the detail scrolls
  // (matches the Leave view detail behaviour on mobile).
  useScrollLock(true);

  useEffect(() => {
    containerRef.current?.scrollTo({ top: 0 });
  }, [record.id]);

  const dateBase = record.work_checked_in_at || record.from_date || record.due_date || record.created_at;
  const workType = getWorkType(record);
  const inTime = formatTime(record.work_checked_in_at);
  const outTime = formatTime(record.work_checked_out_at);
  const duration = formatDuration(record.work_checked_in_at, record.work_checked_out_at);

  const isCheckedOut = record.work_status === "checked_out";
  const isCheckedIn = record.work_status === "checked_in";
  const mediaList = useMemo(() => extractAllMedia(record), [record]);

  const checkInLat = record.work_lat != null ? Number(record.work_lat) : null;
  const checkInLng = record.work_lng != null ? Number(record.work_lng) : null;
  const checkOutLat = record.work_check_out_lat != null ? Number(record.work_check_out_lat) : null;
  const checkOutLng = record.work_check_out_lng != null ? Number(record.work_check_out_lng) : null;

  const detail = record.description?.trim() || "—";

  let statusText = "Pending";
  let statusClass = "bg-amber-500";
  if (isCheckedOut) {
    statusText = "Done";
    statusClass = "bg-emerald-500";
  } else if (isCheckedIn) {
    statusText = "In Progress";
    statusClass = "bg-[#0284c7]";
  }

  const rows: { label: string; value: React.ReactNode; pre?: boolean }[] = [
    { label: $ui("Work Type"), value: workType },
    { label: $ui("Date"), value: formatWeekdayDMY(dateBase) },
    { label: $ui("Check-in Time"), value: inTime },
    { label: $ui("Check-out Time"), value: outTime },
    { label: $ui("Total Duration"), value: duration },
    { label: $ui("Check-in Location"), value: locationText(record.work_address, checkInLat, checkInLng) },
    { label: $ui("Check-out Location"), value: locationText(record.work_check_out_address, checkOutLat, checkOutLng) },
    { label: $ui("Detail"), value: detail, pre: true },
    { label: $ui("Requested on:"), value: formatRequestedOn(record.created_at) },
  ];

  return (
    <div
      ref={containerRef}
      className="leave-detail-panel fixed inset-x-0 bottom-0 top-[var(--app-topbar-height,56px)] z-30 overflow-y-auto overscroll-contain bg-[#f3f5f7] px-3 pt-4 pb-[calc(var(--mobile-bottom-nav-height)+env(safe-area-inset-bottom,0px))] font-sans dark:bg-slate-950 sm:px-6 md:pb-8 md:pt-6 lg:px-8 md:left-[var(--sidebar-width,280px)] sidebar-aware-panel"
      style={{
        WebkitOverflowScrolling: "touch",
      }}
    >
      <div className="space-y-4 sm:space-y-5">
      <div className="flex items-center justify-between gap-3 sm:gap-4">
        <h1 className="wo-detail-heading truncate text-xl font-normal tracking-tight text-foreground">
          {$ui("Working Outside")}
        </h1>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-[4px] border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-2xs transition-colors hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <i className="ri-arrow-left-line text-sm" />
            <span>{$ui("Back")}</span>
          </button>
        </div>
      </div>

      <OutsideWorkEmployeeCard key={record.id} record={record} />

      <section className="rounded-2xl border border-border bg-card p-3.5 shadow-sm sm:p-6">
        <h2 className="wo-detail-heading border-b border-border pb-2.5 text-[11px] font-bold uppercase tracking-wide text-info sm:pb-3 sm:text-xs">
          {$ui("WORKING OUTSIDE INFO")}
        </h2>
        <dl className="mt-2.5 text-[11.5px] leading-relaxed sm:mt-3 sm:text-xs">
          {rows.map((row) => (
            <div key={row.label} className="grid grid-cols-[105px_minmax(0,1fr)] gap-x-3 py-1.5 sm:grid-cols-[minmax(180px,25%)_minmax(0,1fr)] sm:gap-x-4 sm:py-2">
              <dt className="font-medium text-slate-600 dark:text-slate-300">{row.label}</dt>
              <dd className={`min-w-0 break-words text-slate-700 dark:text-slate-200${row.pre ? " whitespace-pre-wrap" : ""}`}>
                {row.value}
              </dd>
            </div>
          ))}
          <div className="grid grid-cols-[105px_minmax(0,1fr)] gap-x-3 py-1.5 sm:grid-cols-[minmax(180px,25%)_minmax(0,1fr)] sm:gap-x-4 sm:py-2">
            <dt className="font-medium text-slate-600 dark:text-slate-300">{$ui("Status")}</dt>
            <dd className="min-w-0 break-words">
              <span className={`px-2.5 py-0.5 ${statusClass} text-white text-[10.5px] font-semibold rounded-xs shadow-2xs inline-block sm:px-3 sm:py-1 sm:text-[11px]`}>
                {$ui(statusText)}
              </span>
            </dd>
          </div>
        </dl>
      </section>

      <div className="space-y-2.5 sm:space-y-3">
        <h2 className="wo-detail-heading text-[11px] font-bold text-[#4a91b8] uppercase tracking-wider dark:text-sky-400 sm:text-xs">{$ui("LOCATION INFO")}</h2>
        <DetailLocationCard
          checkInAddress={record.work_address}
          checkInLat={checkInLat}
          checkInLng={checkInLng}
          checkOutAddress={record.work_check_out_address}
          checkOutLat={checkOutLat}
          checkOutLng={checkOutLng}
        />
      </div>

      <div className="space-y-2.5 sm:space-y-3">
        <h2 className="wo-detail-heading text-[11px] font-bold text-[#4a91b8] uppercase tracking-wider dark:text-sky-400 sm:text-xs">{$ui("ATTACHMENT INFO")}</h2>
        <DetailMediaCard mediaList={mediaList} onOpenLightbox={onOpenLightbox} />
      </div>
      </div>
    </div>
  );
}
