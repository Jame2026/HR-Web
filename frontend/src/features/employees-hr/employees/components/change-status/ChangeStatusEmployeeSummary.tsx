import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { DefaultAvatarSvg } from "@/components/DefaultAvatarSvg";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { getStatusMeta } from "../../constants";
import { formatDMY } from "../../dateUtils";

interface SummaryItemProps {
  label: string;
  value?: string | number | null;
}

function SummaryItem({ label, value }: SummaryItemProps) {
  const displayValue = value === null || value === undefined || String(value).trim() === "" ? "—" : String(value);
  return (
    <div>
      <dd className="text-xs font-semibold text-foreground break-words">{displayValue}</dd>
      <dt className="mt-1 text-[11px] text-muted-foreground">{label}</dt>
    </div>
  );
}

export function ChangeStatusEmployeeSummary({ employee }: { employee: any }) {
  const $ui = useAppUiText();
  const name = formatKhmerFullName(employee);
  const status = getStatusMeta(employee.status || "active");
  const branch = Array.isArray(employee.branches) ? employee.branches[0] : employee.branches;
  const workLocation = Array.isArray(employee.work_locations) ? employee.work_locations[0] : employee.work_locations;

  return (
    <section aria-label={$ui("EMPLOYEE INFO")} className="rounded-lg border border-border bg-white p-3 sm:p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-start">
        <div className="flex items-center gap-3 md:w-64 shrink-0">
          <div className="size-16 shrink-0 overflow-hidden rounded-full border border-border bg-muted shadow-sm">
            {employee.avatar_url ? (
              <img src={employee.avatar_url} alt={name} className="size-full object-cover" />
            ) : (
              <DefaultAvatarSvg />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-foreground break-words">{name}</h3>
            <span className={`mt-2 inline-flex items-center rounded px-2.5 py-1 text-[11px] font-semibold ${status.bg} ${status.text}`}>
              {$ui(employee.status === "active" ? "Employed" : status.label)}
            </span>
          </div>
        </div>

        <dl className="grid flex-1 grid-cols-1 gap-x-5 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-2.5">
            <SummaryItem label={$ui("Employee Code")} value={employee.employee_code || employee.employee_id || employee.biometric_user_id} />
            <SummaryItem label={$ui("Position")} value={employee.position || employee.role} />
            <SummaryItem label={$ui("Division")} value={employee.division} />
          </div>
          <div className="space-y-2.5">
            <SummaryItem label={$ui("Department")} value={employee.department} />
            <SummaryItem label={$ui("Business Unit")} value={branch?.name || employee.bu_full_name || employee.company || employee.code_bu} />
            <SummaryItem label={$ui("Supervisor")} value={employee.line_manager || employee.reports_to} />
            <SummaryItem label={$ui("Head of Department")} value={employee.head_of_department} />
          </div>
          <div className="space-y-2.5">
            <SummaryItem label={$ui("Site")} value={workLocation?.name || employee.site} />
            <SummaryItem label={$ui("Joining Date")} value={formatDMY(employee.join_date || employee.start_date)} />
            <SummaryItem label={$ui("Employee Type")} value={employee.employment_type || employee.employee_type} />
          </div>
        </dl>
      </div>
    </section>
  );
}
