import React from "react";
import type { MissionRecord } from "../types";
import { formatKhmerFullName } from "@/features/workforce/employees/nameUtils";

interface MissionsTableViewProps {
  missions: MissionRecord[];
  onSelectMission: (m: MissionRecord) => void;
  onCheckInOut?: (m: MissionRecord, mode: "check_in" | "check_out") => void;
  onDeleteMission?: (m: MissionRecord) => void;
  canManage?: boolean;
}

const formatDate = (dateStr?: string | null) => {
  if (!dateStr) return "—";
  const clean = dateStr.split("T")[0];
  const parts = clean.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
};

const getStatusBadge = (status?: string, workStatus?: string | null) => {
  if (workStatus === "checked_in") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        Checked In
      </span>
    );
  }
  if (workStatus === "checked_out") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800">
        <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
        Checked Out
      </span>
    );
  }
  switch (status) {
    case "completed":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
          Completed
        </span>
      );
    case "in_progress":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
          In Progress
        </span>
      );
    case "cancelled":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
          Cancelled
        </span>
      );
    case "todo":
    default:
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800">
          Pending
        </span>
      );
  }
};

const getTypeBadge = (type?: string) => {
  const t = (type || "Official Mission").toLowerCase();
  let color = "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800";
  if (t.includes("training")) {
    color = "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800";
  } else if (t.includes("outside") || t.includes("remote")) {
    color = "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800";
  } else if (t.includes("client") || t.includes("visit")) {
    color = "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800";
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${color}`}>
      {type || "Official Mission"}
    </span>
  );
};

export const MissionsTableView: React.FC<MissionsTableViewProps> = ({
  missions,
  onSelectMission,
  onCheckInOut,
  onDeleteMission,
  canManage = true,
}) => {
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full text-left text-xs border-collapse">
        {/* Table Header matching screenshot */}
        <thead>
          <tr className="border-b border-slate-200/90 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold bg-slate-50/50 dark:bg-slate-900/50">
            <th className="py-2.5 px-4 w-12 text-slate-500">No.</th>
            <th className="py-2.5 px-4 min-w-[140px]">
              <div className="flex items-center gap-1.5 cursor-pointer select-none">
                <i className="ri-arrow-up-down-line text-[10px] text-slate-400" />
                <span>Mission Type</span>
              </div>
            </th>
            <th className="py-2.5 px-4 min-w-[200px]">
              <div className="flex items-center gap-1.5 cursor-pointer select-none">
                <i className="ri-arrow-up-down-line text-[10px] text-slate-400" />
                <span>Employee</span>
              </div>
            </th>
            <th className="py-2.5 px-4 min-w-[130px]">
              <div className="flex items-center gap-1.5 cursor-pointer select-none">
                <i className="ri-arrow-up-down-line text-[10px] text-slate-400" />
                <span>Mission Date</span>
              </div>
            </th>
            <th className="py-2.5 px-4 min-w-[220px]">
              <div className="flex items-center gap-1.5 cursor-pointer select-none">
                <i className="ri-arrow-up-down-line text-[10px] text-slate-400" />
                <span>Mission Subject</span>
              </div>
            </th>
            <th className="py-2.5 px-4 min-w-[120px]">
              <div className="flex items-center gap-1.5 cursor-pointer select-none">
                <i className="ri-arrow-up-down-line text-[10px] text-slate-400" />
                <span>Status</span>
              </div>
            </th>
            <th className="py-2.5 px-4 text-right min-w-[100px]">Actions</th>
          </tr>
        </thead>

        {/* Table Body */}
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
          {missions.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-12 text-center text-slate-400 dark:text-slate-500 font-medium text-xs">
                No records found
              </td>
            </tr>
          ) : (
            missions.map((m, idx) => {
              const emp = m.employees as any;
              const empName = emp ? formatKhmerFullName(emp) : "Unassigned";
              const empCode = emp?.employee_code || emp?.biometric_user_id || "";
              const dept = emp?.department || "";
              const dateDisplay = m.from_date === m.to_date || !m.to_date
                ? formatDate(m.from_date)
                : `${formatDate(m.from_date)} – ${formatDate(m.to_date)}`;

              return (
                <tr
                  key={m.id}
                  onClick={() => onSelectMission(m)}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group"
                >
                  {/* No. */}
                  <td className="py-3 px-4 text-slate-500 font-medium">
                    {idx + 1}
                  </td>

                  {/* Mission Type */}
                  <td className="py-3 px-4">
                    {getTypeBadge(m.mission_type)}
                  </td>

                  {/* Employee */}
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      {emp?.avatar_url ? (
                        <img
                          src={emp.avatar_url}
                          alt={empName}
                          className="w-7 h-7 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-[#253C7D]/10 text-[#253C7D] dark:bg-sky-950 dark:text-sky-300 font-semibold flex items-center justify-center text-[10px] shrink-0 border border-[#253C7D]/20">
                          {empName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="truncate">
                        <div className="font-medium text-slate-800 dark:text-slate-100 group-hover:text-[#253C7D] transition-colors truncate">
                          {empName}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {empCode && <span>ID: {empCode}</span>}
                          {empCode && dept && <span> &middot; </span>}
                          {dept && <span>{dept}</span>}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Mission Date */}
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 font-medium">
                    {dateDisplay}
                  </td>

                  {/* Mission Subject */}
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-800 dark:text-slate-100 truncate max-w-xs">
                      {m.title}
                    </div>
                    {m.work_address && (
                      <div className="text-[10px] text-slate-400 flex items-center gap-1 truncate mt-0.5">
                        <i className="ri-map-pin-line text-[10px] text-sky-500 shrink-0" />
                        <span className="truncate">{m.work_address}</span>
                      </div>
                    )}
                  </td>

                  {/* Status */}
                  <td className="py-3 px-4">
                    {getStatusBadge(m.status, m.work_status)}
                  </td>

                  {/* Actions */}
                  <td
                    className="py-3 px-4 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      {m.status === "blocked" ? (
                        <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                          Awaiting approval
                        </span>
                      ) : onCheckInOut && (
                        <button
                          type="button"
                          onClick={() => {
                            const mode = m.work_status === "checked_in" ? "check_out" : "check_in";
                            onCheckInOut(m, mode);
                          }}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                            m.work_status === "checked_in"
                              ? "border-blue-400 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                              : "border-emerald-400 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                          }`}
                        >
                          <i className="ri-map-pin-user-line mr-1" />
                          {m.work_status === "checked_in" ? "Check Out" : "Check In"}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onSelectMission(m)}
                        className="w-7 h-7 rounded border border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                        title="View Details"
                      >
                        <i className="ri-eye-line text-xs" />
                      </button>

                      {canManage && onDeleteMission && (
                        <button
                          type="button"
                          onClick={() => onDeleteMission(m)}
                          className="w-7 h-7 rounded border border-slate-200 hover:border-rose-300 dark:border-slate-700 dark:hover:border-rose-800 bg-white dark:bg-slate-800 text-slate-400 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                          title="Delete Mission"
                        >
                          <i className="ri-delete-bin-line text-xs" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};

