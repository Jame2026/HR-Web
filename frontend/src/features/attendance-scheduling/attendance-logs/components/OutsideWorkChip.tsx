import { useUiText } from "@/hooks/useUiText";
import type { AttendanceRecord } from "../types";
import { isOutsideWorkAttendance } from "./outsideWorkDetails";
import { outsideCheckoutDetails } from "../outsideCheckoutDetails";

/**
 * Marks a normal attendance row whose punch was taken outside the office
 * (Working Outside / mission check-in). Sits next to the sibling chips
 * (Outside checkout, Auto checkout) so the reason for the odd punch is
 * readable straight from the log.
 */
export function OutsideWorkChip({ record }: { record: AttendanceRecord }) {
  const $ui = useUiText();
  if (!record.clock_in || !isOutsideWorkAttendance(record)) return null;
  // One outside badge is enough: when the check-out was also outside, the
  // Outside chip already explains the punch and carries its reason/evidence.
  if (outsideCheckoutDetails(record)) return null;

  return (
    <span
      title={$ui("Checked in outside the office")}
      className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400"
    >
      <i aria-hidden="true" className="ri-map-pin-line" />
      {$ui("Outside")}
    </span>
  );
}
