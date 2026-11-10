import React, { useState } from "react";
import type { Employee } from "../../types";
import { formatKhmerFullName } from "@/features/employees-hr/employees/nameUtils";
import { getApproverInitials } from "../../utils/missionDateUtils";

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
}

export const ViewMissionTabs: React.FC<ViewMissionTabsProps> = ({
  teamEmployees = [],
  approvers,
}) => {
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
      <div className="border-b border-slate-200 dark:border-slate-800 flex items-center gap-8">
        <button
          type="button"
          onClick={() => setActiveTab("team")}
          className={`pb-3 text-xs cursor-pointer transition-colors ${
            activeTab === "team"
              ? "font-bold text-slate-900 dark:text-white border-b-2 border-[#0284c7] -mb-[1px]"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 font-medium"
          }`}
        >
          Other Employee on Mission
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("approvers")}
          className={`pb-3 text-xs cursor-pointer transition-colors ${
            activeTab === "approvers"
              ? "font-bold text-slate-900 dark:text-white border-b-2 border-[#0284c7] -mb-[1px]"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 font-medium"
          }`}
        >
          Approvers Information
        </button>
      </div>

      {/* Tab 1: Other Employee on Mission */}
      {activeTab === "team" && (
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
            EMPLOYEE ON MISSION
          </h3>
          <div className="overflow-x-auto border-t border-slate-100 dark:border-slate-800 text-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold select-none">
                  <th className="py-2.5 px-4 w-14 text-center font-normal">No.</th>
                  <th className="py-2.5 px-4 font-normal">Employee Code</th>
                  <th className="py-2.5 px-4 font-normal">Employee Name</th>
                  <th className="py-2.5 px-4 font-normal">Department</th>
                  <th className="py-2.5 px-4 font-normal">Designation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {teamEmployees.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-slate-700 dark:text-slate-300 font-semibold text-xs"
                    >
                      Empty Allotment
                    </td>
                  </tr>
                ) : (
                  teamEmployees.map((emp, idx) => {
                    const empName = formatKhmerFullName(emp as any);
                    const empCode = emp.employee_code || "—";
                    const dept = (emp as any).department || "—";
                    const desig = (emp as any).position || (emp as any).role || "—";
                    return (
                      <tr key={emp.id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 text-center text-slate-400">{idx + 1}</td>
                        <td className="py-3 px-4 text-slate-800 dark:text-slate-200 font-medium">{empCode}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            {emp.avatar_url ? (
                              <img src={emp.avatar_url} alt={empName} className="w-7 h-7 rounded-full object-cover" />
                            ) : (
                              <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                {getApproverInitials(empName)}
                              </div>
                            )}
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{empName}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{dept}</td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{desig}</td>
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
      {activeTab === "approvers" && (
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
            APPROVERS INFORMATION
          </h3>
          <div className="border border-slate-200 dark:border-slate-800 rounded-sm overflow-hidden text-xs">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50/60 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 w-14 text-center">No.</th>
                  <th className="py-2.5 px-4 w-40">Approval condition</th>
                  <th className="py-2.5 px-4 w-52">Flow title</th>
                  <th className="py-2.5 px-4 w-36">Flow Type</th>
                  <th className="py-2.5 px-4">Approver</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {/* Row 1: Direct Supervisor */}
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 text-center text-slate-400 font-semibold">1</td>
                  <td className="py-3 px-4 font-bold text-slate-700 dark:text-slate-200">AND</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 font-medium">Direct Supervisor</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                      Supervisor
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {supervisor.avatar_url ? (
                        <img
                          src={supervisor.avatar_url}
                          alt={supervisor.name}
                          className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs">
                          {getApproverInitials(supervisor.name)}
                        </div>
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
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
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 text-center text-slate-400 font-semibold">2</td>
                  <td className="py-3 px-4 font-bold text-slate-700 dark:text-slate-200">AND</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 font-medium">Head of Department / HR</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                      HR Admin
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {hod.avatar_url ? (
                        <img
                          src={hod.avatar_url}
                          alt={hod.name}
                          className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs">
                          <i className="ri-user-star-line text-sm" />
                        </div>
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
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

