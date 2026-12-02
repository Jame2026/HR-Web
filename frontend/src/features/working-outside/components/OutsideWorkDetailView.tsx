import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useEffect, useMemo } from "react";
import type { OutsideWorkDetailViewProps } from "../types";
import { formatTime, formatDuration, getWorkType, extractAllMedia } from "../utils";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { ViewMissionHeader } from "@/features/missions/components/view-detail/ViewMissionHeader";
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
  onCheckOut,
  onOpenLightbox,
}: OutsideWorkDetailViewProps) {
  const $ui = useAppUiText();

  useEffect(() => {
    window.scrollTo({ top: 0 });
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
    <div className="p-4 sm:p-6 max-w-[1400px] mx-auto min-h-screen space-y-6 relative pb-16">
      <ViewMissionHeader
        title={$ui("View Working Outside Detail")}
        onBack={onBack}
        actions={
          isCheckedIn && onCheckOut ? (
            <Button type="button" onClick={() => onCheckOut(record)}>
              <AppIcon className="ri-logout-circle-r-line size-4" />
              <span>{$ui("Check Out")}</span>
            </Button>
          ) : null
        }
      />

      <OutsideWorkEmployeeCard key={record.id} record={record} />

      <div className="space-y-4 pt-4">
        <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("WORKING OUTSIDE INFO")}</h2>
        <div className="grid grid-cols-[130px_minmax(0,1fr)] sm:grid-cols-[200px_minmax(0,1fr)] gap-y-3 text-xs">
          {rows.map((row) => (
            <React.Fragment key={row.label}>
              <div className="text-foreground font-normal">{row.label}</div>
              <div className={`text-foreground font-normal break-words${row.pre ? " whitespace-pre-wrap" : ""}`}>
                {row.value}
              </div>
            </React.Fragment>
          ))}
          <div className="text-foreground font-normal pt-1">{$ui("Status")}</div>
          <div className="pt-1">
            <span className={`px-3 py-1 ${statusClass} text-white text-[11px] font-semibold rounded-xs shadow-2xs inline-block`}>
              {$ui(statusText)}
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-3 pt-4">
        <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("LOCATION INFO")}</h2>
        <DetailLocationCard
          checkInAddress={record.work_address}
          checkInLat={checkInLat}
          checkInLng={checkInLng}
          checkOutAddress={record.work_check_out_address}
          checkOutLat={checkOutLat}
          checkOutLng={checkOutLng}
        />
      </div>

      <div className="space-y-3 pt-4">
        <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("ATTACHMENT INFO")}</h2>
        <DetailMediaCard mediaList={mediaList} onOpenLightbox={onOpenLightbox} />
      </div>
    </div>
  );
}
