import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect } from "react";
import type { DisciplinaryRecord } from "../types";
import { formatDateDMY } from "../utils/formatters";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { asResult } from "@/shared/api/recordLookups";
import { fetchEmployeeById } from "@/features/employees-hr/employees/services/employeeLookup";
import { formatEmployeePosition } from "@/shared/lib/employeeName";
import { DefaultAvatarSvg } from "@/components/DefaultAvatarSvg";

interface WarningDetailEmployeeCardProps {
  record: DisciplinaryRecord;
}

export const WarningDetailEmployeeCard = memo(function WarningDetailEmployeeCard({
  record,
}: WarningDetailEmployeeCardProps) {
  const $ui = useAppUiText();
  const [profile, setProfile] = useState<any>(null);
  const [showSalary, setShowSalary] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    if (!record.employee_id) return;
    let active = true;
    asResult(fetchEmployeeById(record.employee_id))
      .then(({ data }) => {
        if (active && data) setProfile(data);
      });
    return () => {
      active = false;
    };
  }, [record.employee_id]);

  const emp = profile || record.employees;
  const empName = emp ? formatKhmerFullName(emp) : "—";
  const avatarUrl = profile?.avatar_url || record.employees?.avatar_url;
  const empCode = profile?.employee_code || profile?.biometric_user_id || record.employees?.employee_id || "3783";

  const rawRole = formatEmployeePosition(profile?.position || profile?.role, profile?.employee_level) || record.employees?.role || "Staff";
  const designation = rawRole.toLowerCase().startsWith("staff") ? rawRole : `Staff, ${rawRole}`;

  const department = profile?.department || profile?.division || record.employees?.department || "General";
  const supervisor =
    profile?.line_manager ||
    (profile?.manager ? formatKhmerFullName(profile.manager) : "Unknown");

  const empType = profile?.employment_type ? profile.employment_type.toUpperCase() : "FULL-TIME";
  const contractType = profile?.contract_type ? profile.contract_type.toUpperCase() : "PERMANENT (UDC)";

  const site = profile?.site || profile?.work_locations?.name || profile?.branches?.name || record.branches?.name || "8887";
  const rawJoinDate = profile?.join_date || profile?.start_date || (record.employees as any)?.join_date || "2025-07-28";
  const joiningDate = formatDateDMY(rawJoinDate);

  const currency = profile?.contract_rate_currency || "USD";
  const frequency = profile?.contract_rate_frequency || "Monthly";
  const salaryText = showSalary ? String(profile?.basic_salary || profile?.contract_rate || "500") : "*****";

  const statusLabel =
    profile?.status && profile.status.toLowerCase() !== "active"
      ? profile.status.replace(/_/g, " ").toUpperCase()
      : "Employed";

  return (
    <div className="bg-white border border-border rounded-lg p-5 flex flex-col sm:flex-row items-start gap-6">
      {/* Avatar & Status Badge */}
      <div className="w-32 sm:w-36 flex flex-col items-center shrink-0 pt-0.5">
        <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-full overflow-hidden bg-muted border border-border shrink-0 flex items-center justify-center">
          {avatarUrl && !avatarError ? (
            <img
              src={avatarUrl}
              alt=""
              onError={() => setAvatarError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <DefaultAvatarSvg />
          )}
        </div>
        <span className="mt-2 px-2.5 py-0.5 text-[10px] font-bold text-white bg-[#14b8a6] rounded shadow-2xs text-center whitespace-nowrap">
          {$ui(statusLabel)}
        </span>
      </div>

      {/* Details Grid */}
      <div className="flex-1 w-full">
        <h4 className="text-sm font-bold text-foreground mb-3">{empName}</h4>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-y-3.5 gap-x-8 text-xs">
          {/* Col 1 */}
          <div className="space-y-3">
            <div>
              <p className="font-normal text-foreground">{empCode}</p>
              <p className="text-[11px] text-muted-foreground font-normal">{$ui("Employee Code")}</p>
            </div>
            <div>
              <p className="font-normal text-foreground">{designation}</p>
              <p className="text-[11px] text-muted-foreground font-normal">{$ui("Position")}</p>
            </div>
            <div>
              <p className="font-normal text-foreground uppercase">{department}</p>
              <p className="text-[11px] text-muted-foreground font-normal">{$ui("Department")}</p>
            </div>
          </div>

          {/* Col 2 */}
          <div className="space-y-3">
            <div>
              <p className="font-normal text-foreground">{supervisor}</p>
              <p className="text-[11px] text-muted-foreground font-normal">{$ui("Supervisor")}</p>
            </div>
            <div>
              <p className="font-normal text-foreground">{empType}</p>
              <p className="text-[11px] text-muted-foreground font-normal">{$ui("Employee Type")}</p>
            </div>
            <div>
              <p className="font-normal text-foreground">{contractType}</p>
              <p className="text-[11px] text-muted-foreground font-normal">{$ui("Contract Type")}</p>
            </div>
          </div>

          {/* Col 3 */}
          <div className="space-y-3">
            <div>
              <p className="font-normal text-foreground">{site}</p>
              <p className="text-[11px] text-muted-foreground font-normal">{$ui("Site")}</p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-normal text-foreground">{currency} {$ui(salaryText)}</span>
                <span className="px-1.5 py-0.2 text-[9px] font-bold bg-[#3b82f6] text-white rounded">
                  {frequency}
                </span>
                <span className="px-1.5 py-0.2 text-[9px] font-bold bg-[#60a5fa] text-white rounded">{$ui("Gross")}</span>
                <button
                  type="button"
                  onClick={() => setShowSalary(!showSalary)}
                  title={showSalary ? $ui("Hide salary") : $ui("Show salary")}
                  className="cursor-pointer text-muted-foreground hover:text-foreground ml-0.5"
                >
                  <i className={showSalary ? "ri-eye-off-line text-xs" : "ri-eye-line text-xs"} />
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground font-normal mt-0.5">{$ui("Rate")}</p>
            </div>
            <div>
              <p className="font-normal text-foreground">{joiningDate}</p>
              <p className="text-[11px] text-muted-foreground font-normal">{$ui("Joining Date")}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
