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
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-border max-w-3xl w-full my-auto overflow-hidden text-xs flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between bg-muted">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center font-bold text-sm">
              <i className="ri-map-pin-user-line" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">{$ui("Working Outside Detail")}</h2>
              <p className="text-[11px] text-muted-foreground">{$ui("Detailed GPS, punch log, and media evidence")}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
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
              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground dark:hover:text-slate-200 hover:bg-accent transition-colors cursor-pointer"
              aria-label={$ui("Close")}
            >
              <i className="ri-close-line text-base" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          <OutsideWorkEmployeeCard record={record} />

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

