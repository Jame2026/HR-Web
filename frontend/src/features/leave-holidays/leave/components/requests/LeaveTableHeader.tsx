import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

const headerCell =
  "whitespace-nowrap px-3.5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-[#64748B] select-none";

/** Desktop table headers; bulk selection is intentionally not a column here. */
export const LeaveTableHeader = memo(function LeaveTableHeader() {
  const $ui = useAppUiText();
  return (
    <thead>
      <tr className="border-b border-[#E2E8F0] bg-white">
        <th className={`${headerCell} w-14`}>{$ui("No.")}</th>
        <th className={`${headerCell} min-w-[200px]`}>{$ui("Employee")}</th>
        <th className={`${headerCell} min-w-[170px]`}>{$ui("Leave Type")}</th>
        <th className={`${headerCell} min-w-[160px]`}>{$ui("Date")}</th>
        <th className={`${headerCell} min-w-[200px]`}>{$ui("Reason")}</th>
        <th className={`${headerCell} min-w-[160px]`}>{$ui("Remark")}</th>
        <th className={`${headerCell} w-32 text-center`}>{$ui("Status")}</th>
        <th className="w-16 px-2 py-3">
          <span className="sr-only">{$ui("Actions")}</span>
        </th>
      </tr>
    </thead>
  );
});
