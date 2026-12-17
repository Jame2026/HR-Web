import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, type ReactNode } from "react";
import type { Employee } from "../../types";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { getApproverInitials } from "../../utils/missionDateUtils";
import { ApprovalFlowSummary, ApprovalProgressTable } from "@/features/system-admin-audit/approval-flows/ApprovalFlowSummary";
import type { ApprovalProgress } from "@/features/system-admin-audit/approval-flows/types";

interface ApproverObj {
  name: string;
  avatar_url?: string;
  position?: string;
}

interface ViewMissionTabsProps {
  teamEmployees?: Employee[];
  approvers?: {
    supervisor?: ApproverObj;
    headOfDepartment?: ApproverObj;
  };
  /** Global Approval instance; when set, its steps replace the fixed approver table. */
  approvalInstanceId?: string;
  approvalProgress?: ApprovalProgress;
  /** True when a Global Approval manages the mission, even if this user may not open it. */
  managedByGlobalApproval?: boolean;
  /** Changes when the mission changes, so the approval summary reloads. */
  approvalRefreshKey?: string;
  /** A super admin's Record: saved directly, nobody approves it. */
  recordedDirectly?: boolean;
  /** Replaces the first tab's built-in team table, e.g. with the employees table of a grouped mission. */
  teamContent?: ReactNode;
  /** Label of the first tab when teamContent is given. */
  teamLabel?: ReactNode;
  /** Several approvals (one per employee of the mission), each shown under its employee's name. */
  approvalSections?: { id: string; label: string }[];
}

export const ViewMissionTabs: React.FC<ViewMissionTabsProps> = ({
  teamEmployees = [],
  approvers,
  approvalInstanceId,
  approvalProgress,
  managedByGlobalApproval = false,
  approvalRefreshKey,
  recordedDirectly = false,
  teamContent,
  teamLabel,
  approvalSections,
}) => {
  const $ui = useAppUiText();
  const [activeTab, setActiveTab] = useState<"team" | "approvers">("team");

  const supervisor = approvers?.supervisor || {
    name: "Yos Steven",
    position: "Supervisor",
  };
  const hod = approvers?.headOfDepartment || {
    name: "Head of Department / HR",
    position: "HR Admin",
  };

  return (
    <div className="space-y-6 pt-4">
      {/* Tabs navigation */}
      <div className="border-b border-border flex items-center gap-8">
        <button
          type="button"
          onClick={() => setActiveTab("team")}
          className={`pb-3 text-xs cursor-pointer transition-colors ${
            activeTab === "team"
              ? "font-bold text-foreground border-b-2 border-[#0284c7] -mb-[1px]"
              : "text-muted-foreground hover:text-foreground dark:hover:text-slate-300 font-medium"
          }`}
        >{teamContent ? teamLabel : $ui("Other Employee on Mission")}</button>
        <button
          type="button"
          onClick={() => setActiveTab("approvers")}
          className={`pb-3 text-xs cursor-pointer transition-colors ${
            activeTab === "approvers"
              ? "font-bold text-foreground border-b-2 border-[#0284c7] -mb-[1px]"
              : "text-muted-foreground hover:text-foreground dark:hover:text-slate-300 font-medium"
          }`}
        >{$ui("Approvers Information")}</button>
      </div>

      {/* Tab 1: Other Employee on Mission */}
      {activeTab === "team" && teamContent}

      {activeTab === "team" && !teamContent && (
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("EMPLOYEE ON MISSION")}</h3>
          <div className="overflow-x-auto border-t border-border text-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-foreground font-semibold select-none">
                  <th className="py-2.5 px-4 w-14 text-center font-normal">{$ui("No.")}</th>
                  <th className="py-2.5 px-4 font-normal">{$ui("Employee Code")}</th>
                  <th className="py-2.5 px-4 font-normal">{$ui("Employee Name")}</th>
                  <th className="py-2.5 px-4 font-normal">{$ui("Division")}</th>
                  <th className="py-2.5 px-4 font-normal">{$ui("Department")}</th>
                  <th className="py-2.5 px-4 font-normal">{$ui("Position")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {teamEmployees.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 text-center text-foreground font-semibold text-xs"
                    >{$ui("Empty Allotment")}</td>
                  </tr>
                ) : (
                  teamEmployees.map((emp, idx) => {
                    const empName = formatKhmerFullName(emp as any);
                    const empCode = emp.employee_code || "—";
                    const division = (emp as any).division || "—";
                    const dept = (emp as any).department || "—";
                    const desig = (emp as any).position || (emp as any).role || "—";
                    return (
                      <tr key={emp.id || idx} className="hover:bg-accent">
                        <td className="py-3 px-4 text-center text-muted-foreground">{idx + 1}</td>
                        <td className="py-3 px-4 text-foreground font-medium">{empCode}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            {emp.avatar_url ? (
                              <img src={emp.avatar_url} alt={empName} className="w-7 h-7 rounded-full object-cover" />
                            ) : (
                              <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold text-foreground">
                                {$ui(getApproverInitials(empName))}
                              </div>
                            )}
                            <span className="font-semibold text-foreground">{empName}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-foreground">{division}</td>
                        <td className="py-3 px-4 text-foreground">{dept}</td>
                        <td className="py-3 px-4 text-foreground">{desig}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Approvers Information */}
      {activeTab === "approvers" && approvalSections && approvalSections.length > 1 && (
        <div className="space-y-5">
          <div className="space-y-1">
            <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("APPROVERS INFORMATION")}</h3>
            <p className="text-xs text-muted-foreground">{$ui("Any of these approvers can decide the mission. The first approval or rejection applies to every employee.")}</p>
          </div>
          {approvalSections.map((section) => (
            <div key={section.id} className="space-y-2">
              <p className="text-xs font-semibold text-foreground">{section.label}</p>
              <ApprovalFlowSummary id={section.id} refreshKey={approvalRefreshKey} />
            </div>
          ))}
        </div>
      )}

      {activeTab === "approvers" && !(approvalSections && approvalSections.length > 1) && approvalInstanceId && (
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("APPROVERS INFORMATION")}</h3>
          <ApprovalFlowSummary id={approvalInstanceId} refreshKey={approvalRefreshKey} />
        </div>
      )}

      {activeTab === "approvers" && !approvalInstanceId && managedByGlobalApproval && (
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("APPROVERS INFORMATION")}</h3>
          {approvalProgress
            ? <ApprovalProgressTable review={approvalProgress} />
            : <p className="py-2 text-xs text-muted-foreground">{$ui("This mission uses Global Approval.")}</p>}
        </div>
      )}

      {activeTab === "approvers" && !approvalInstanceId && recordedDirectly && (
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider border-b border-border pb-3">{$ui("APPROVERS INFO")}</h3>
          <p className="py-2 text-xs text-muted-foreground">{$ui("Recorded directly without approval.")}</p>
        </div>
      )}

      {activeTab === "approvers" && !approvalInstanceId && !managedByGlobalApproval && !recordedDirectly && (
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("APPROVERS INFORMATION")}</h3>
          <div className="border border-border rounded-sm overflow-hidden text-xs">
            <table className="w-full text-left border-collapse">
              <thead className="bg-muted text-foreground font-semibold border-b border-border">
                <tr>
                  <th className="py-2.5 px-4 w-14 text-center">{$ui("No.")}</th>
                  <th className="py-2.5 px-4 w-40">{$ui("Approval condition")}</th>
                  <th className="py-2.5 px-4 w-52">{$ui("Flow title")}</th>
                  <th className="py-2.5 px-4 w-36">{$ui("Flow Type")}</th>
                  <th className="py-2.5 px-4">{$ui("Approver")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {/* Row 1: Direct Supervisor */}
                <tr className="hover:bg-accent">
                  <td className="py-3 px-4 text-center text-muted-foreground font-semibold">1</td>
                  <td className="py-3 px-4 font-bold text-foreground">{$ui("AND")}</td>
                  <td className="py-3 px-4 text-foreground font-medium">{$ui("Direct Supervisor")}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded bg-muted text-foreground text-[11px] font-medium border border-border">{$ui("Supervisor")}</span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {supervisor.avatar_url ? (
                        <img
                          src={supervisor.avatar_url}
                          alt={supervisor.name}
                          className="w-8 h-8 rounded-full object-cover shrink-0 border border-border"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0 border border-border text-foreground font-bold text-xs">
                          {$ui(getApproverInitials(supervisor.name))}
                        </div>
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="font-semibold text-xs text-foreground truncate leading-tight">
                          {supervisor.name}
                        </span>
                        {supervisor.position && (
                          <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight mt-0.5">
                            {supervisor.position}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>

                {/* Row 2: Head of Department / HR */}
                <tr className="hover:bg-accent">
                  <td className="py-3 px-4 text-center text-muted-foreground font-semibold">2</td>
                  <td className="py-3 px-4 font-bold text-foreground">{$ui("AND")}</td>
                  <td className="py-3 px-4 text-foreground font-medium">{$ui("Head of Department / HR")}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded bg-muted text-foreground text-[11px] font-medium border border-border">{$ui("HR Admin")}</span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {hod.avatar_url ? (
                        <img
                          src={hod.avatar_url}
                          alt={hod.name}
                          className="w-8 h-8 rounded-full object-cover shrink-0 border border-border"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0 border border-border text-foreground font-bold text-xs">
                          <i className="ri-user-star-line text-sm" />
                        </div>
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="font-semibold text-xs text-foreground truncate leading-tight">
                          {hod.name}
                        </span>
                        {hod.position && (
                          <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight mt-0.5">
                            {hod.position}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

