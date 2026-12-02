import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useMemo, useEffect } from "react";
import type { OutsideWorkDetailViewProps } from "../types";
import { parseDateSegments, formatTime, formatDuration, getWorkType, extractAllMedia } from "../utils";
import { OutsideWorkEmployeeCard } from "./OutsideWorkEmployeeCard";
import { DetailOverviewCard } from "./DetailOverviewCard";
import { DetailTimeCard } from "./DetailTimeCard";
import { DetailLocationCard } from "./DetailLocationCard";
import { DetailMediaCard } from "./DetailMediaCard";

export function OutsideWorkDetailModal({
  record,
  onBack: onClose,
  onCheckOut,
  onOpenLightbox,
}: OutsideWorkDetailViewProps) {
  const $ui = useAppUiText();
  const dateBase =
    record.work_checked_in_at ||
    record.from_date ||
    record.due_date ||
    record.created_at;

  const dateSegments = useMemo(() => parseDateSegments(dateBase), [dateBase]);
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

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5 animate-in fade-in-50"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={$ui("Working Outside Detail")}
        className="bg-white rounded-2xl shadow-2xl border border-border max-w-3xl w-full min-w-0 overflow-hidden text-xs flex flex-col max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2.5rem)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header — stays fixed while only the body scrolls */}
        <div className="px-3 sm:px-5 py-3.5 border-b border-border flex flex-wrap items-center justify-between gap-3 bg-muted shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 shrink-0 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center font-bold text-sm">
              <i className="ri-map-pin-user-line" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-foreground truncate">{$ui("Working Outside Detail")}</h2>
              <p className="text-[11px] text-muted-foreground truncate">{$ui("Detailed GPS, punch log, and media evidence")}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {isCheckedIn && onCheckOut && (
              <button
                type="button"
                onClick={() => onCheckOut(record)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg text-white bg-blue-600 hover:bg-blue-700 shadow-2xs transition-colors cursor-pointer"
              >
                <i className="ri-logout-circle-r-line" />{$ui("Check Out")}</button>
            )}

            {isCheckedOut ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <i className="ri-checkbox-circle-fill text-emerald-600 text-xs" />{$ui("Done")}</span>
            ) : isCheckedIn ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />{$ui("In Progress")}</span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold rounded-full bg-muted text-foreground border border-border">{$ui("Pending")}</span>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 shrink-0 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground dark:hover:text-slate-200 hover:bg-accent transition-colors cursor-pointer"
              aria-label={$ui("Close")}
            >
              <i className="ri-close-line text-base" />
            </button>
          </div>
        </div>

        {/* Scrollable Body — the only part of the dialog that scrolls */}
        <div className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain p-3 sm:p-5 space-y-4 sm:space-y-5">
          <OutsideWorkEmployeeCard key={record.id} record={record} />

          <DetailOverviewCard
            dateSegments={dateSegments}
            workType={workType}
            inTime={inTime}
            outTime={outTime}
            duration={duration}
          />

          <DetailTimeCard
            inTime={inTime}
            outTime={outTime}
            duration={duration}
          />

          <DetailLocationCard
            checkInAddress={record.work_address}
            checkInLat={checkInLat}
            checkInLng={checkInLng}
            checkOutAddress={record.work_check_out_address}
            checkOutLat={checkOutLat}
            checkOutLng={checkOutLng}
          />

          <DetailMediaCard
            mediaList={mediaList}
            onOpenLightbox={onOpenLightbox}
          />
        </div>
      </div>
    </div>
  );
}

