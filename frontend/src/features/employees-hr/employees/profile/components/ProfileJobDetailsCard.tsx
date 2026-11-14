import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { MyEmployee } from "../types";
import { STATUS_STYLES } from "../constants";
import { isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";
import { formatDMY } from "@/features/employees-hr/employees/dateUtils";

interface ProfileJobDetailsCardProps {
  employee: MyEmployee | null;
  employeeLoading: boolean;
  tenure: number | null;
  email?: string;
}

export const ProfileJobDetailsCard = memo(function ProfileJobDetailsCard({
  employee,
  employeeLoading,
  tenure,
  email,
}: ProfileJobDetailsCardProps) {
  const $ui = useAppUiText();
  return (
    <div className="pt-2 border-t border-border">
      <label className="text-[12px] font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5 mb-3">
        <i className="ri-briefcase-line text-primary text-sm" />{$ui("Job Details")}</label>
      {employeeLoading ? (
        <p className="text-[13px] text-muted-foreground mt-1.5 flex items-center gap-1.5">
          <i className="ri-loader-4-line animate-spin" />{$ui("Loading job details...")}</p>
      ) : employee ? (
        <div className="border border-border rounded-2xl divide-y divide-gray-50 overflow-hidden shadow-2xs">
          <div className="flex items-center justify-between px-4 py-3 bg-white">
            <span className="text-[12px] text-muted-foreground">{$ui("Job Title")}</span>
            <span className="text-[13px] font-medium text-foreground text-right">
              {employee.role || "—"}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3 bg-white">
            <span className="text-[12px] text-muted-foreground">{$ui("Department")}</span>
            <span className="text-[13px] font-medium text-foreground text-right">
              {employee.department || "—"}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3 bg-white">
            <span className="text-[12px] text-muted-foreground">{$ui("Branch")}</span>
            <span className="text-[13px] font-medium text-foreground text-right">
              {employee.branches?.name || "—"}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3 bg-white">
            <span className="text-[12px] text-muted-foreground">{$ui("Status")}</span>
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize ${
                STATUS_STYLES[employee.status] || "bg-muted text-muted-foreground"
              }`}
            >
              {$ui(employee.status.replace("_", " "))}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3 bg-white">
            <span className="text-[12px] text-muted-foreground">{$ui("Joined")}</span>
            <span className="text-[13px] font-medium text-foreground text-right">
              {$ui(formatDMY(employee.join_date))}
              {tenure !== null && (
                <span className="text-muted-foreground">
                  {" "}{$ui("&middot;")}{tenure}{" "}{$ui("yr")}{tenure !== 1 ? "s" : ""}
                </span>
              )}
            </span>
          </div>
          {employee.candidate_code && (
            <div className="flex items-center justify-between px-4 py-3 bg-blue-50/50">
              <span className="text-[12px] text-foreground flex items-center gap-1.5 font-medium">
                <i className="ri-fingerprint-line text-primary"></i>{$ui("Candidate ID")}</span>
              <span className="text-[12px] font-bold text-primary font-mono px-2 py-0.5 bg-white border border-blue-200/60 rounded">
                {employee.candidate_code}
              </span>
            </div>
          )}
          {employee.location && (
            <div className="flex items-center justify-between px-4 py-3 bg-white">
              <span className="text-[12px] text-muted-foreground">{$ui("Location")}</span>
              <span className="text-[13px] font-medium text-foreground text-right">
                {employee.location}
              </span>
            </div>
          )}
          {employee.notice_period && (
            <div className="flex items-center justify-between px-4 py-3 bg-white">
              <span className="text-[12px] text-muted-foreground">{$ui("Notice Period")}</span>
              <span className="text-[13px] font-medium text-foreground text-right">
                {employee.notice_period}
              </span>
            </div>
          )}
          {employee.resume_url && (
            <div className="flex items-center justify-between px-4 py-3 bg-white">
              <span className="text-[12px] text-muted-foreground">{$ui("Resume / CV")}</span>
              <a
                href={employee.resume_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[12px] font-semibold text-blue-600 hover:text-blue-800 hover:underline inline-flex items-center gap-1"
              >
                <i className="ri-file-pdf-line"></i>{$ui("View CV")}</a>
            </div>
          )}
        </div>
      ) : (
        <p className="text-[13px] text-muted-foreground mt-1.5">{$ui("We couldn't find an employee record matching your account")}{" "}
          {isPhoneSyntheticEmail(email) ? $ui("phone") : $ui("email")} (
          {isPhoneSyntheticEmail(email)
            ? formatDisplayPhone(syntheticEmailToPhone(email))
            : email}
          ).
        </p>
      )}
    </div>
  );
});
