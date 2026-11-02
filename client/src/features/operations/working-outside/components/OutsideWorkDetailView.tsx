import React, { useMemo } from "react";
import type { OutsideWorkDetailViewProps } from "../types";
import { parseDateSegments, formatTime, formatDuration, getWorkType, extractAllMedia } from "../utils";
import { OutsideWorkEmployeeCard } from "./OutsideWorkEmployeeCard";
import { DetailOverviewCard } from "./DetailOverviewCard";
import { DetailTimeCard } from "./DetailTimeCard";
import { DetailLocationCard } from "./DetailLocationCard";
import { DetailMediaCard } from "./DetailMediaCard";

export function OutsideWorkDetailView({
  record,
  onBack,
  onCheckOut,
  onOpenLightbox,
}: OutsideWorkDetailViewProps) {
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

  return (
    <div className="w-full space-y-2.5 pb-6">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-400 bg-white dark:bg-slate-800 border border-blue-200/70 dark:border-slate-700 rounded-md hover:bg-blue-50/80 dark:hover:bg-slate-700/60 shadow-2xs transition-colors cursor-pointer"
        >
          <i className="ri-arrow-left-line text-xs" />
          Back to Working Outside
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Working Outside Detail
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            View detailed information about this outside work record.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isCheckedIn && onCheckOut && (
            <button
              type="button"
              onClick={() => onCheckOut(record)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md text-white bg-blue-600 hover:bg-blue-700 shadow-2xs transition-colors cursor-pointer"
            >
              <i className="ri-logout-circle-r-line" />
              Check Out Now
            </button>
          )}

          {isCheckedOut ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80">
              <i className="ri-checkbox-circle-fill text-emerald-600 text-xs" />
              Done
            </span>
          ) : isCheckedIn ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/80">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
              In Progress
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              <i className="ri-time-line text-[11px]" />
              Pending
            </span>
          )}
        </div>
      </div>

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
  );
}
