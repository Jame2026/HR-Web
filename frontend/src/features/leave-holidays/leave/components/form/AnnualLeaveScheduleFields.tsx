import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Dispatch, SetStateAction } from "react";
import { TimeSegmentInput } from "@/components/common/TimeSegmentInput";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import type { LeaveFormData } from "../../types";

const readonlyClassName =
  "h-[36px] w-full cursor-default rounded-[6px] border border-slate-200 bg-slate-100 px-3.5 text-sm text-foreground dark:border-border dark:bg-muted dark:text-muted-foreground";

interface AnnualLeaveScheduleProps {
  formData: LeaveFormData;
  setFormData: Dispatch<SetStateAction<LeaveFormData>>;
}

/** Period Type + Leave For (Full Day / Half Day), shown above the date fields for annual leave. */
export function AnnualLeaveScheduleHeader({ formData, setFormData }: Readonly<AnnualLeaveScheduleProps>) {
  const $ui = useAppUiText();
  if (formData.leave_type !== "annual") return null;
  const isHalf = formData.annual_period === "half";

  const setHalf = (half: boolean) => {
    setFormData((previous) => ({
      ...previous,
      annual_period: half ? "half" : "daily",
      // Default a half shift to the morning half of a standard day; the user can change it.
      ...(half
        ? {
            annual_start_time: previous.annual_start_time || "08:00 AM",
            annual_end_time: previous.annual_end_time || "12:00 PM",
          }
        : {}),
    }));
  };

  return (
    <>
      <FieldRow label={$ui("Period Type")}>
        <input readOnly tabIndex={-1} value={$ui("Daily")} aria-label={$ui("Period Type")} className={`max-w-md ${readonlyClassName}`} />
      </FieldRow>

      <FieldRow label={$ui("Leave For")}>
        <div className="flex flex-wrap items-center gap-6 text-sm text-foreground">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="annual_leave_for"
              checked={!isHalf}
              onChange={() => setHalf(false)}
              className="size-4 cursor-pointer accent-[#0284c7]"
            />
            <span>{$ui("Full Day")}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="annual_leave_for"
              checked={isHalf}
              onChange={() => setHalf(true)}
              className="size-4 cursor-pointer accent-[#0284c7]"
            />
            <span>{$ui("Half Day")}</span>
          </label>
        </div>
      </FieldRow>
    </>
  );
}

interface AnnualLeaveScheduleDetailsProps extends AnnualLeaveScheduleProps {
  /** Computed day count from the selected dates, shown read-only for full-day leave. */
  requestedDays: number;
}

/** Half day: From/To Time. Full day: read-only Leave Period. */
export function AnnualLeaveScheduleDetails({
  formData,
  setFormData,
  requestedDays,
}: Readonly<AnnualLeaveScheduleDetailsProps>) {
  const $ui = useAppUiText();
  if (formData.leave_type !== "annual") return null;

  if (formData.annual_period !== "half") {
    return (
      <FieldRow label={$ui("Leave Period")} required>
        <input
          readOnly
          tabIndex={-1}
          value={requestedDays}
          aria-label={$ui("Leave Period")}
          className={`max-w-md ${readonlyClassName}`}
        />
      </FieldRow>
    );
  }

  return (
    <>
      <FieldRow label={$ui("From Time")} required>
        <div className="max-w-md">
          <TimeSegmentInput
            value={formData.annual_start_time || "08:00 AM"}
            onChange={(value) => setFormData((previous) => ({ ...previous, annual_start_time: value }))}
          />
        </div>
      </FieldRow>

      <FieldRow label={$ui("To Time")} required>
        <div className="max-w-md">
          <TimeSegmentInput
            value={formData.annual_end_time || "12:00 PM"}
            onChange={(value) => setFormData((previous) => ({ ...previous, annual_end_time: value }))}
          />
        </div>
      </FieldRow>
    </>
  );
}
