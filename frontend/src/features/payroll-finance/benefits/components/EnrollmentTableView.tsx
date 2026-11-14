import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { Enrollment } from "../types";
import { initials } from "../constants";

interface EnrollmentTableViewProps {
  enrollments: Enrollment[];
  canManage: boolean;
  onToggleEnrollmentStatus: (enrollment: Enrollment) => void;
}

export const EnrollmentTableView = memo(function EnrollmentTableView({
  enrollments,
  canManage,
  onToggleEnrollmentStatus,
}: EnrollmentTableViewProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-3xl border border-border shadow-2xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              <th className="px-5 py-3.5">{$ui("Employee Name")}</th>
              <th className="px-5 py-3.5">{$ui("Department / Role")}</th>
              <th className="px-5 py-3.5">{$ui("Enrolled Plan")}</th>
              <th className="px-5 py-3.5">{$ui("Provider")}</th>
              <th className="px-5 py-3.5">{$ui("Enrollment Date")}</th>
              <th className="px-5 py-3.5">{$ui("Coverage Status")}</th>
              <th className="px-5 py-3.5 text-right">{$ui("Actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {enrollments.map((enr) => {
              const emp = enr.employees;
              const plan = enr.benefit_plans;

              return (
                <tr key={enr.id} className="hover:bg-accent transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-[#17254E] text-white flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden shadow-xs">
                        {emp?.avatar_url ? (
                          <img src={emp.avatar_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span>{initials(emp?.first_name, emp?.last_name)}</span>
                        )}
                      </div>
                      <div>
                        <Link
                          to={`/employees/${emp?.id}`}
                          className="font-extrabold text-foreground hover:text-primary transition-colors"
                        >
                          {emp ? $ui("{{value0}} {{value1}}", { value0: (emp.last_name), value1: (emp.first_name) }) : "—"}
                        </Link>
                        <p className="text-[11px] text-muted-foreground font-medium">{emp?.role}</p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className="font-semibold text-foreground bg-muted px-2.5 py-0.5 rounded-full text-[11px]">
                      {emp?.department || $ui("General")}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className="font-extrabold text-foreground">{plan?.name || "—"}</span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className="font-bold text-foreground">{plan?.provider || "—"}</span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap font-medium text-foreground">
                    {enr.enrolled_date
                      ? new Date(enr.enrolled_date).toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric", year: "numeric" })
                      : "—"}
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${enr.status === "enrolled" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-rose-50 text-rose-700 border border-rose-200"}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${enr.status === "enrolled" ? "bg-emerald-500" : "bg-rose-500"}`} />
                      {enr.status === "enrolled" ? $ui("Enrolled Active") : $ui("Opted Out")}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap text-right">
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => onToggleEnrollmentStatus(enr)}
                        className={`px-3 py-1 rounded-xl text-xs font-bold transition-colors cursor-pointer border shadow-2xs ${enr.status === "enrolled" ? "bg-white hover:bg-rose-50 text-rose-600 border-rose-200" : "bg-primary hover:bg-primary text-primary-foreground border-transparent"}`}
                      >
                        {enr.status === "enrolled" ? $ui("Opt Out") : $ui("Re-enroll")}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
});
