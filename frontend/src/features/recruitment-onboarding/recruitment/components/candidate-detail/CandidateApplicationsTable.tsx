import { memo } from "react";
import type { CandidateApplication } from "../../types";
import { STAGE_CONFIG } from "../../constants";
import { formatDateTime } from "../../hireUtils";

interface CandidateApplicationsTableProps {
  applications: CandidateApplication[];
}

function getOutcomeBadge(outcome?: string) {
  switch (outcome) {
    case "hired":
      return <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">Hired</span>;
    case "rejected":
      return <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-200">Rejected</span>;
    case "withdrawn":
      return <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-100 text-slate-700">Withdrawn</span>;
    case "on_hold":
      return <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">On Hold</span>;
    default:
      return <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-100 text-blue-800 border border-blue-200">In Progress</span>;
  }
}

export const CandidateApplicationsTable = memo(function CandidateApplicationsTable({
  applications,
}: CandidateApplicationsTableProps) {
  if (applications.length === 0) {
    return (
      <div className="text-center py-6 text-xs text-gray-400">
        No historical applications recorded.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50/70 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
            <th className="px-4 py-2.5">Vacancy / Position</th>
            <th className="px-4 py-2.5">Department &amp; Branch</th>
            <th className="px-4 py-2.5">Applied Date</th>
            <th className="px-4 py-2.5">Current Stage</th>
            <th className="px-4 py-2.5">Outcome</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 font-medium">
          {applications.map((app, idx) => {
            const stageCfg = STAGE_CONFIG[app.stage] || STAGE_CONFIG.cv_received;
            return (
              <tr key={app.id || idx} className="hover:bg-slate-50/50 transition-colors">
                <td className="px-4 py-3">
                  <div className="font-bold text-gray-900">
                    {app.job_postings?.title || "General Application"}
                  </div>
                  {app.source && (
                    <span className="text-[10px] text-gray-400">via {app.source}</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="text-gray-700">
                    {app.job_postings?.department || "General"}
                  </div>
                  {app.job_postings?.branches?.name && (
                    <div className="text-[10px] text-gray-400">
                      {app.job_postings.branches.name}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-500 text-[11px]">
                  {formatDateTime(app.applied_at)}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${stageCfg.bg} ${stageCfg.text} border ${stageCfg.border}`}>
                    <i className={`${stageCfg.icon} text-[10px]`} />
                    {stageCfg.label}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {getOutcomeBadge(app.outcome)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
