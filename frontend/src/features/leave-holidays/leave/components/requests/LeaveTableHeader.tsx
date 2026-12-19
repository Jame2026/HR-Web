import { useRecordColumns } from "@/features/attendance-scheduling/attendance-logs/components/requestAppearance";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

const headerCell =
  "whitespace-nowrap px-3.5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-[#64748B] select-none";

/** Desktop table headers; bulk selection is intentionally not a column here. */
export const LeaveTableHeader = memo(function LeaveTableHeader() {
  const $ui = useAppUiText();
  const { columnProps, headingText } = useRecordColumns();
  return (
    <thead>
      <tr className="border-b border-[#E2E8F0] bg-white">
        <th {...columnProps("No.")} className={`${headerCell} w-14`}>{headingText("No.")}</th>
        <th {...columnProps("Employee")} className={`${headerCell} min-w-[200px]`}>{headingText("Employee")}</th>
        <th {...columnProps("Leave Type")} className={`${headerCell} min-w-[170px]`}>{headingText("Leave Type")}</th>
        <th {...columnProps("Date")} className={`${headerCell} min-w-[160px]`}>{headingText("Date")}</th>
        <th {...columnProps("Reason")} className={`${headerCell} min-w-[200px]`}>{headingText("Reason")}</th>
        <th {...columnProps("Remark")} className={`${headerCell} min-w-[160px]`}>{headingText("Remark")}</th>
        <th {...columnProps("Status")} className={`${headerCell} w-32 text-center`}>{headingText("Status")}</th>
        <th className="w-16 px-2 py-3">
          <span className="sr-only">{$ui("Actions")}</span>
        </th>
      </tr>
    </thead>
  );
});
