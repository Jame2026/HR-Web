import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useStorageImage } from "@/hooks/useStorageImage";
import { memo, useEffect, useState, type ReactNode } from "react";
import { fetchEmployeeById } from "@/features/employees-hr";
import { getStatusMeta } from "@/features/employees-hr/employees/constants";
import { formatEmployeePosition } from "@/shared/lib/employeeName";
import type { LeaveRequest } from "../../types";
import { formatDMY, getLeaveEmployeeInitials, getLeaveEmployeeName } from "../../utils/leaveDisplayUtils";

interface LeaveDetailEmployeeInfoProps {
  request: LeaveRequest;
  actions?: ReactNode;
}

export const LeaveDetailEmployeeInfo = memo(function LeaveDetailEmployeeInfo({
  request,
  actions,
}: LeaveDetailEmployeeInfoProps) {
  const $ui = useAppUiText();
  const [fullEmployee, setFullEmployee] = useState<any>(null);
  const [supervisorName, setSupervisorName] = useState("");
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchFullEmployee() {
      const data = await fetchEmployeeById(request.employee_id);
      if (!data || !active) return;

      setFullEmployee(data);
      if (data.reports_to) {
        const supervisor = await fetchEmployeeById(data.reports_to);
        if (active && supervisor) setSupervisorName(getLeaveEmployeeName(supervisor));
      }
    }

    if (request.employee_id) void fetchFullEmployee();
    return () => {
      active = false;
    };
  }, [request.employee_id]);

  const emp: any = fullEmployee || request.employees;
  const empName = getLeaveEmployeeName(emp);
  // Avatars live in a private bucket, so the stored path needs a signed URL
  // before it can render; a failed load falls back to initials instead of
  // leaking the alt text across the card.
  const avatarUrl = useStorageImage(emp?.avatar_url);
  const showAvatar = Boolean(avatarUrl) && failedAvatar !== avatarUrl;
  const branch = Array.isArray(emp?.branches) ? emp.branches[0] : emp?.branches;
  const workLocation = Array.isArray(emp?.work_locations) ? emp.work_locations[0] : emp?.work_locations;
  const employeeStatus = String(emp?.status || "active").toLowerCase();
  const statusMeta = getStatusMeta(employeeStatus);
  const statusLabel = employeeStatus === "active" ? "Employed" : statusMeta.label;
  const statusClassName = employeeStatus === "active"
    ? "bg-emerald-400 text-white"
    : `${statusMeta.bg} ${statusMeta.text}`;

  const columns = [
    [
      {
        label: $ui("Employee Code"),
        value: emp?.employee_code || emp?.employee_id || emp?.biometric_user_id || "—",
      },
      {
        label: $ui("Position"),
        value: formatEmployeePosition(emp?.position || emp?.role, emp?.employee_level) || "—",
      },
      { label: $ui("Division"), value: emp?.division || "—" },
    ],
    [
      { label: $ui("Department"), value: emp?.department || "—" },
      {
        label: $ui("Business Unit"),
        value: branch?.name || emp?.bu_full_name || emp?.company || emp?.code_bu || "—",
      },
      {
        label: $ui("Supervisor"),
        value: supervisorName || emp?.line_manager || "—",
      },
      { label: $ui("Head of Department"), value: emp?.head_of_department || "—" },
    ],
    [
      { label: $ui("Site"), value: workLocation?.name || emp?.site || "—" },
      {
        label: $ui("Joining Date"),
        value: formatDMY(emp?.join_date || emp?.start_date) || "—",
      },
      {
        label: $ui("Employee Type"),
        value: emp?.employment_type || emp?.employee_type || "—",
      },
    ],
  ];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
        <h2 className="text-xs font-bold uppercase tracking-wide text-[#4a91b8] dark:text-sky-400">
          {$ui("Employee Info")}
        </h2>
        {actions}
      </div>

      <div className="mt-3 flex items-center gap-3 rounded-xl bg-slate-50/70 p-3 dark:bg-slate-800/40 sm:p-5 md:mt-5 md:gap-6 md:p-5">
        <div className="flex shrink-0 flex-col items-center justify-center gap-2 md:w-60 md:self-stretch md:gap-3 md:border-r md:border-slate-200 md:pr-7 dark:md:border-slate-800">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white text-base font-bold text-slate-700 shadow-sm sm:h-40 sm:w-40 sm:text-4xl sm:ring-4 sm:ring-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:sm:ring-slate-900 lg:h-48 lg:w-48">
            {showAvatar ? (
              <img
                src={avatarUrl}
                alt={empName}
                onError={() => setFailedAvatar(avatarUrl ?? null)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span aria-hidden="true">{getLeaveEmployeeInitials(emp)}</span>
            )}
          </div>
          <span className={`hidden rounded-full px-3 py-1 text-[10px] font-semibold shadow-2xs sm:inline-flex ${statusClassName}`}>
            {$ui(statusLabel)}
          </span>
        </div>

        <div className="min-w-0 flex-1 md:pl-1">
          <h3 className="break-words text-base font-bold tracking-tight text-slate-800 dark:text-slate-100 sm:text-lg md:mb-5">
            {empName}
          </h3>
          <dl className="mt-1 hidden grid-cols-1 gap-x-8 gap-y-5 sm:mt-5 sm:grid sm:grid-cols-2 md:mt-0 lg:grid-cols-3">
            {columns.map((column, columnIndex) => (
              <div key={columnIndex} className="space-y-5">
                {column.map((detail) => (
                  <div key={detail.label} className="min-w-0">
                    <dd className="break-words text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {detail.value}
                    </dd>
                    <dt className="mt-1 text-[11px] font-normal text-slate-400 dark:text-slate-500">
                      {detail.label}
                    </dt>
                  </div>
                ))}
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
});
