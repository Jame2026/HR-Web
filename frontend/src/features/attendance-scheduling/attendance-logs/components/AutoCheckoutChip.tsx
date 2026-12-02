import { useUiText } from "@/hooks/useUiText";
import type { AttendanceRecord } from "../types";

export function AutoCheckoutChip({ record }: { record: AttendanceRecord }) {
  const $ui = useUiText();
  if (!record.clock_out || !/\bauto checkout at\b/i.test(record.notes || "")) return null;

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
      <i className="ri-time-line" aria-hidden="true" />
      {$ui("Auto Checkout")}
    </span>
  );
}
