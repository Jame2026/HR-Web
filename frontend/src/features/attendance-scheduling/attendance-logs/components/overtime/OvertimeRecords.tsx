import type { ColumnName } from "../recordAppearance";
import { useRecordColumns } from "../requestAppearance";
import { useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { RequestEmployee, RequestStatus } from "../RequestRecordCells";
import { RequestActionMenu } from "../RequestActionMenu";
import { overtimeActions } from "./overtimeActions";
import { OvertimeActionDialog, type OvertimeAction } from "./OvertimeActionDialog";
import { formatYMDToDMY } from "../../hooks/attendanceDateRangeUtils";
import type { Employee } from "../../types";
import type { OvertimeStatus } from "../../types/overtimeTypes";

export interface OvertimeRecord {
  employee_id: string;
  created_at: string;
  updated_at?: string;
  approved_at?: string | null;
  creator_name?: string | null;
  approver?: Pick<Employee, "display_name" | "first_name" | "last_name"> | null;
  managed_by_global_approval?: boolean;
  attachment_url?: string | null;
  attachment_name?: string | null;
  can_decide: boolean;
  can_void: boolean;
  void_reason?: string | null;
  can_delete: boolean;
  approval_instance_id: string | null;
  approval_decision_version?: number;
  id: string;
  employees: Employee | null;
  from_date: string;
  to_date: string;
  time_in: string;
  time_out: string;
  overtime_type: string;
  overtime_hours: number;
  reason: string;
  remark?: string | null;
  break_minutes: number;
  rejection_reason?: string | null;
  status: OvertimeStatus | "cancelled" | "voided";
}

export type SortField = "employee" | "from_date" | "status";
interface Props {
  records: OvertimeRecord[];
  highlight: string | null;
  offset: number;
  sort: { field: SortField; ascending: boolean };
  onSort: (field: SortField) => void;
  onView: (id: string) => void;
  onSaved: () => void;
}

const cell = "px-3.5 py-3.5 align-middle";
const heading = "whitespace-nowrap px-3.5 py-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground";

function dates(record: OvertimeRecord) {
  const start = formatYMDToDMY(record.from_date);
  if (record.from_date === record.to_date) return start;
  return `${start} – ${formatYMDToDMY(record.to_date)}`;
}

function times(record: OvertimeRecord) {
  return `${record.time_in.slice(0, 5)} – ${record.time_out.slice(0, 5)}`;
}

export function OvertimeRecords({ records, highlight, offset, sort, onSort, onView, onSaved }: Readonly<Props>) {
  const ui = useUiText();
  const { columnProps, headingText } = useRecordColumns();
  const [decision, setDecision] = useState<{ record: OvertimeRecord; action: OvertimeAction }>();
  function actions(record: OvertimeRecord) {
    return <RequestActionMenu overtime
      onView={() => onView(record.id)}
      {...overtimeActions(record, action => setDecision({ record, action }))}
    />;
  }
  function sortable(field: SortField, label: ColumnName) {
    const active = sort.field === field;
    const direction = sort.ascending ? "ascending" : "descending";
    const icon = sort.ascending ? "ri-arrow-up-line" : "ri-arrow-down-line";
    return (
      <th {...columnProps(label)} scope="col" className={heading} aria-sort={active ? direction : "none"}>
        <button type="button" onClick={() => onSort(field)} className="inline-flex items-center gap-1 uppercase tracking-wide hover:text-primary">
          {headingText(label)}<i aria-hidden="true" className={active ? `${icon} text-primary` : "ri-arrow-up-down-line"} />
        </button>
      </th>
    );
  }

  if (!records.length) return (
    <div className="py-12 text-center text-muted-foreground">
      <i aria-hidden="true" className="ri-file-list-3-line mb-2 block text-3xl" />
      <p className="font-semibold text-foreground">{ui("No records found")}</p>
      <p className="mt-0.5 text-[11px]">{ui("There are no requests matching your search or filters.")}</p>
    </div>
  );

  return (
    <>
      <div className="hidden min-h-[220px] overflow-x-auto md:block">
        <table className="w-full min-w-[1040px] border-collapse text-left text-[13px]">
          <thead><tr className="border-b border-border">
            <th {...columnProps("No.")} scope="col" className={heading}>{headingText("No.")}</th>
            {sortable("employee", "Employee")}
            {sortable("from_date", "Date")}
            {(["Overtime Type", "Time In", "Time Out", "Hours", "Reason"] as const).map(label =>
              <th {...columnProps(label)} scope="col" key={label} className={heading}>{headingText(label)}</th>)}
            {sortable("status", "Status")}
            <th scope="col" className="w-16 px-2"><span className="sr-only">{ui("Actions")}</span></th>
          </tr></thead>
          <tbody>
            {records.map((row, index) => (
              <tr key={row.id} className={`border-b border-border/60 last:border-0 ${highlight === row.id ? "bg-primary/10" : "hover:bg-muted/40"}`}>
                <td {...columnProps("No.")} className={`${cell} text-xs tabular-nums text-muted-foreground`}>{offset + index + 1}</td>
                <td {...columnProps("Employee")} className={`${cell} min-w-[200px] max-w-[260px]`}><RequestEmployee employee={row.employees} onInspect={() => onView(row.id)} /></td>
                <td {...columnProps("Date")} className={cell}><button type="button" onClick={() => onView(row.id)} className="text-left font-semibold tabular-nums hover:text-primary">{dates(row)}</button></td>
                <td {...columnProps("Overtime Type")} className={cell}>{ui(row.overtime_type)}</td>
                <td {...columnProps("Time In")} className={cell}>{row.time_in.slice(0, 5)}</td>
                <td {...columnProps("Time Out")} className={cell}>{row.time_out.slice(0, 5)}</td>
                <td {...columnProps("Hours")} className={`${cell} tabular-nums`}>{row.overtime_hours}</td>
                <td {...columnProps("Reason")} className={`${cell} min-w-40 max-w-xs break-words`}>{row.reason}</td>
                <td {...columnProps("Status")} className={cell}><RequestStatus status={row.status} /></td>
                <td className="px-2 text-center">{actions(row)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 p-3 md:hidden">
        {records.map(row => (
          <article key={row.id} className={`rounded-xl border p-4 ${highlight === row.id ? "bg-primary/10" : "bg-card"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <RequestEmployee employee={row.employees} onInspect={() => onView(row.id)} />
              <div className="flex items-center gap-2"><RequestStatus status={row.status} />{actions(row)}</div>
            </div>
            <button type="button" onClick={() => onView(row.id)} className="mt-3 flex w-full flex-wrap justify-between gap-2 border-t pt-3 text-left text-sm font-semibold tabular-nums">
              <span>{dates(row)}</span><span>{times(row)}</span>
            </button>
            <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
              <span>{ui(row.overtime_type)}</span><span>{row.overtime_hours} {ui("Hours")}</span>
            </div>
            <p className="mt-3 break-words text-[13px]">{row.reason}</p>
          </article>
        ))}
      </div>
      {decision && <OvertimeActionDialog {...decision} close={() => setDecision(undefined)} onSaved={onSaved} />}
    </>
  );
}
