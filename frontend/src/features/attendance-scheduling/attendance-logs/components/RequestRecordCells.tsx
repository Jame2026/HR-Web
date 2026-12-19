import { RecordStatus } from "./requestAppearance";
import { useUiText } from "@/hooks/useUiText";
import { Avatar, AvatarImage, AvatarFallback } from "@/shared/components/ui/avatar";
import { getAttendanceEmployeeName } from "../utils/employeeNameUtils";
import type { Employee } from "../types";

const statuses = {
  record: { label: "Recorded", dot: "bg-sky-500", text: "text-sky-700 dark:text-sky-400" },
  pending: { label: "Pending", dot: "bg-amber-500", text: "text-amber-700 dark:text-amber-400" },
  approved: { label: "Approved", dot: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-400" },
  rejected: { label: "Rejected", dot: "bg-rose-500", text: "text-rose-700 dark:text-rose-400" },
  voided: { label: "Voided", dot: "bg-slate-400", text: "text-muted-foreground" },
  cancelled: { label: "Cancelled", dot: "bg-slate-400", text: "text-muted-foreground" },
};

/**
 * Show the translated status dot and label, defaulting to Pending styling.
 */
export function RequestStatus({ status }: Readonly<{ status: keyof typeof statuses }>) {
  return <RecordStatus {...(statuses[status] || statuses.pending)} />;
}

/**
 * Show employee identity with avatar fallback and a link to details.
 */
export function RequestEmployee({ employee, onInspect }: Readonly<{ employee?: Employee | null; onInspect?: () => void }>) {
  const $ui = useUiText();
  const name = getAttendanceEmployeeName(employee);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("");
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar className="size-[34px] ring-1 ring-inset ring-border">
        <AvatarImage src={employee?.avatar_url || undefined} alt="" className="object-cover" />
        <AvatarFallback className="bg-slate-100 text-slate-600">{initials}</AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <button type="button" onClick={onInspect} className="block max-w-full cursor-pointer truncate text-left text-[13px] font-semibold text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{name}</button>
        {employee?.employee_code && <div className="mt-0.5 inline-flex rounded-none border border-border bg-white px-1.5 py-0.5 text-[11px] leading-none tabular-nums text-slate-600">{$ui("ID")} {employee.employee_code}</div>}
      </div>
    </div>
  );
}
