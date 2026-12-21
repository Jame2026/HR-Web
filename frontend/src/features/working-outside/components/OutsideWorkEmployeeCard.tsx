import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { MissionRecord } from "../types";
import { formatEmployeePosition } from "@/shared/lib/employeeName";

interface OutsideWorkEmployeeCardProps {
  record: MissionRecord;
}

function formatDMY(dateStr?: string | null): string {
  if (!dateStr) return "—";
  try {
    const clean = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr;
    const parts = clean.split("-");
    if (parts.length === 3) {
      const [y, m, d] = parts;
      return `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
    }
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  } catch {
    return dateStr || "—";
  }
}

function getInitials(emp?: any) {
  if (!emp) return "—";
  if (emp.display_name) {
    const parts = emp.display_name.trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return emp.display_name.slice(0, 2).toUpperCase();
  }
  const f = emp.first_name?.[0] || "";
  const l = emp.last_name?.[0] || "";
  return (f + l).toUpperCase() || "—";
}

function getEmployeeFullName(emp?: any): string {
  if (!emp) return "—";
  if (emp.display_name) return emp.display_name;
  if (emp.full_name) return emp.full_name;
  const name = `${emp.first_name || ""} ${emp.last_name || ""}`.trim();
  return name || "—";
}

export const OutsideWorkEmployeeCard = memo(function OutsideWorkEmployeeCard({
  record,
}: OutsideWorkEmployeeCardProps) {
  const $ui = useAppUiText();
  const emp = record.employees;
  const empName = getEmployeeFullName(emp);
  const empInitials = getInitials(emp);
  const empCode = emp?.employee_code || "—";
  const department = emp?.department || "—";
  const site = emp?.site || emp?.branches?.name || "—";
  const position =
    formatEmployeePosition((emp as any)?.position || emp?.role, (emp as any)?.employee_level) || "—";
  const businessUnit = emp?.bu_full_name || emp?.branches?.name || "—";
  const joiningDate = formatDMY(emp?.join_date || emp?.start_date);
  const division = emp?.division || "—";
  const supervisor = emp?.line_manager || emp?.reports_to || "—";
  const headOfDepartment = emp?.head_of_department || "—";
  const employeeType = emp?.employment_type?.replace(/_/g, "-").toUpperCase() || "—";

  const rawStatus = (emp as { status?: string | null } | undefined)?.status;
  const statusLabel = !rawStatus || rawStatus.toLowerCase() === "active" ? "Employed" : rawStatus;
  const statusClassName =
    !rawStatus || rawStatus.toLowerCase() === "active"
      ? "bg-emerald-400 text-white"
      : "bg-slate-200 text-slate-700";

  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const avatarUrl = emp?.avatar_url || null;
  const showAvatar = Boolean(avatarUrl) && failedAvatar !== avatarUrl;

  const columns = [
    [
      { label: $ui("Employee Code"), value: empCode },
      { label: $ui("Position"), value: position },
      { label: $ui("Division"), value: division },
    ],
    [
      { label: $ui("Department"), value: department },
      { label: $ui("Business Unit"), value: businessUnit },
      { label: $ui("Supervisor"), value: supervisor },
      { label: $ui("Head of Department"), value: headOfDepartment },
    ],
    [
      { label: $ui("Site"), value: site },
      { label: $ui("Joining Date"), value: joiningDate },
      { label: $ui("Employee Type"), value: employeeType },
    ],
  ];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
        <h2 className="wo-detail-heading text-xs font-bold uppercase tracking-wider text-[#4a91b8] dark:text-sky-400 sm:text-[13px]">
          {$ui("Employee Info")}
        </h2>
      </div>

      <div className="mt-3 flex items-center gap-3 rounded-xl bg-slate-50/70 p-3 dark:bg-slate-800/40 sm:mt-5 sm:p-5 md:gap-6">
        <div className="flex shrink-0 flex-col items-center justify-center gap-2 md:w-60 md:self-stretch md:gap-3 md:border-r md:border-slate-200 md:pr-7 dark:md:border-slate-800">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white text-base font-bold text-slate-700 shadow-sm sm:h-40 sm:w-40 sm:text-4xl sm:ring-4 sm:ring-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:sm:ring-slate-900 lg:h-48 lg:w-48">
            {showAvatar ? (
              <img
                src={avatarUrl as string}
                alt={empName}
                onError={() => setFailedAvatar(avatarUrl)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span aria-hidden="true">{empInitials}</span>
            )}
          </div>
          <span className={`hidden rounded-full px-3 py-1 text-[10px] font-semibold shadow-2xs sm:inline-flex ${statusClassName}`}>
            {$ui(statusLabel)}
          </span>
        </div>

        <div className="min-w-0 flex-1 md:pl-1">
          <h3 className="wo-detail-heading break-words text-[15px] font-semibold tracking-tight text-slate-800 dark:text-slate-100 sm:text-lg sm:font-bold md:mb-5">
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