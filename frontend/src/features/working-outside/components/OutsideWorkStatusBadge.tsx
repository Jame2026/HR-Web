import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { OutsideWorkStatus } from "./outsideWorkRecordView";

export function OutsideWorkStatusBadge({ status }: { status: OutsideWorkStatus }) {
  const $ui = useAppUiText();

  if (status === "done") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
        <i className="ri-checkbox-circle-fill text-emerald-600 text-xs" />{$ui("Done")}</span>
    );
  }

  if (status === "in_progress") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
        <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />{$ui("In Progress")}</span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">{$ui("Pending")}</span>
  );
}
