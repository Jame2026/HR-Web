import React from "react";

interface CreateMissionApproverSectionProps {
  supervisorAvatarUrl?: string;
  displayedSupervisorName: string;
  supervisorPosition?: string;
  hodAvatarUrl?: string;
  displayedHodName: string;
  hodPosition?: string;
  isSpecificHod: boolean;
  getApproverInitials: (name: string) => string;
}

export const CreateMissionApproverSection: React.FC<CreateMissionApproverSectionProps> = ({
  supervisorAvatarUrl,
  displayedSupervisorName,
  supervisorPosition,
  hodAvatarUrl,
  displayedHodName,
  hodPosition,
  isSpecificHod,
  getApproverInitials,
}) => {
  return (
    <div className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800">
      <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
        APPROVER INFORMATION
      </h3>

      <div className="border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden text-xs">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700 select-none">
            <tr>
              <th className="py-2.5 px-4 w-12 text-center">No.</th>
              <th className="py-2.5 px-4 w-36">Approval condition</th>
              <th className="py-2.5 px-4 w-40">Flow title</th>
              <th className="py-2.5 px-4 w-36">Flow Type</th>
              <th className="py-2.5 px-4">Approver</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
              <td className="py-2.5 px-4 text-center text-slate-400 font-semibold">1</td>
              <td className="py-2.5 px-4 font-bold text-slate-700 dark:text-slate-200">AND</td>
              <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 font-medium">Direct Supervisor</td>
              <td className="py-2.5 px-4">
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                  Supervisor
                </span>
              </td>
              <td className="py-2.5 px-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  {supervisorAvatarUrl ? (
                    <img
                      src={supervisorAvatarUrl}
                      alt={displayedSupervisorName}
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
                      {getApproverInitials(displayedSupervisorName)}
                    </div>
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
                      {displayedSupervisorName}
                    </span>
                    {supervisorPosition && (
                      <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                        {supervisorPosition}
                      </span>
                    )}
                  </div>
                </div>
              </td>
            </tr>
            <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
              <td className="py-2.5 px-4 text-center text-slate-400 font-semibold">2</td>
              <td className="py-2.5 px-4 font-bold text-slate-700 dark:text-slate-200">AND</td>
              <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 font-medium">Head of Department / HR</td>
              <td className="py-2.5 px-4">
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                  HR Admin
                </span>
              </td>
              <td className="py-2.5 px-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  {hodAvatarUrl ? (
                    <img
                      src={hodAvatarUrl}
                      alt={displayedHodName}
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                    />
                  ) : isSpecificHod ? (
                    <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
                      {getApproverInitials(displayedHodName)}
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-sky-50 dark:bg-sky-950/40 text-[#0284c7] dark:text-sky-400 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs font-bold text-xs">
                      <i className="ri-user-star-line text-sm" />
                    </div>
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
                      {displayedHodName}
                    </span>
                    {hodPosition && (
                      <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                        {hodPosition}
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
  );
};

