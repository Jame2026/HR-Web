import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useMemo } from "react";
import type { OvertimeRecord } from "../types/overtimeTypes";
import { OVERTIME_STATUS_CONFIG } from "../types/overtimeTypes";
import { OvertimeFilterBar } from "../components/overtime/OvertimeFilterBar";
import { formatTime } from "../constants";
import { formatBiometricId } from "@/lib/biometricUtils";
import { getAttendanceEmployeeName, getAttendanceEmployeeInitials } from "../utils/employeeNameUtils";

interface OvertimeTabProps {
  records: OvertimeRecord[];
  canManage: boolean;
  canManageSettings?: boolean;
  onOpenCreate: () => void;
  onCreateNew?: () => void;
  onCreateRequest?: () => void;
  onCreateRequestFor?: () => void;
  onOpenSettings?: () => void;
  onExport: () => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onDelete: (id: string) => void;
}

export const OvertimeTab = memo(function OvertimeTab({
  records,
  canManage,
  canManageSettings = false,
  onOpenCreate,
  onCreateNew,
  onCreateRequest,
  onCreateRequestFor,
  onOpenSettings,
  onExport,
  onApprove,
  onReject,
  onDelete,
}: OvertimeTabProps) {
  const $ui = useAppUiText();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (filterType !== "all" && r.overtime_type !== filterType) return false;
      if (filterStatus !== "all" && r.status !== filterStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const empName = `${r.employees?.last_name || ""} ${r.employees?.first_name || ""}`.toLowerCase();
        const empDisplay = (r.employees?.display_name || "").toLowerCase();
        const empFull = (r.employees?.full_name || "").toLowerCase();
        const reason = (r.reason || "").toLowerCase();
        const remark = (r.remark || "").toLowerCase();
        if (!empName.includes(q) && !empDisplay.includes(q) && !empFull.includes(q) && !reason.includes(q) && !remark.includes(q)) return false;
      }
      return true;
    });
  }, [records, filterType, filterStatus, searchQuery]);

  return (
    <div>
      <OvertimeFilterBar
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        filterType={filterType}
        setFilterType={setFilterType}
        filterStatus={filterStatus}
        setFilterStatus={setFilterStatus}
        recordsCount={filtered.length}
        onExport={onExport}
        onOpenCreate={onOpenCreate}
        onCreateNew={onCreateNew}
        onCreateRequest={onCreateRequest}
        onCreateRequestFor={onCreateRequestFor}
        onOpenSettings={onOpenSettings}
        canManage={canManage}
        canManageSettings={canManageSettings}
      />

      {filtered.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-3xl border border-border shadow-2xs">
          <div className="w-14 h-14 bg-muted text-muted-foreground rounded-2xl flex items-center justify-center text-3xl mx-auto mb-3">
            <i className="ri-time-line" />
          </div>
          <h3 className="text-base font-bold text-foreground">{$ui("No Overtime Records Found")}</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">{$ui("No overtime entries match your filter criteria. Click \"+ New Overtime\" to submit an overtime record.")}</p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-border shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                  <th className="px-5 py-3.5 whitespace-nowrap">{$ui("Employee")}</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">{$ui("Type & Period")}</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">{$ui("Date(s)")}</th>
                  <th className="px-4 py-3.5 text-center whitespace-nowrap">{$ui("Time In / Out")}</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">{$ui("Reason & Remark")}</th>
                  <th className="px-4 py-3.5 text-center whitespace-nowrap">{$ui("Attachment")}</th>
                  <th className="px-4 py-3.5 text-center whitespace-nowrap">{$ui("Status")}</th>
                  {canManage && <th className="px-4 py-3.5 text-right whitespace-nowrap">{$ui("Actions")}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((r) => {
                  const emp = r.employees;
                  const cfg = OVERTIME_STATUS_CONFIG[r.status] || OVERTIME_STATUS_CONFIG.pending;

                  return (
                    <tr key={r.id} className="hover:bg-accent transition-colors">
                      {/* Employee */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-[#17254E] text-white flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden shadow-2xs">
                            {emp?.avatar_url ? (
                              <img src={emp.avatar_url} alt={getAttendanceEmployeeName(emp)} className="w-full h-full object-cover" />
                            ) : (
                              <span>{getAttendanceEmployeeInitials(emp)}</span>
                            )}
                          </div>
                          <div className="min-w-0 flex flex-col justify-center">
                            <p className="font-bold text-foreground text-sm leading-tight truncate">
                              {getAttendanceEmployeeName(emp, "Unknown")}
                            </p>
                            {emp?.biometric_user_id ? (
                              <div className="mt-1">
                                <span
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-muted text-foreground dark:bg-slate-800 dark:text-slate-300 border border-border shrink-0"
                                  title={$ui("BU Biometric ID: {{value0}}", { value0: (emp.biometric_user_id) })}
                                >
                                  <i className="ri-fingerprint-line text-[10.5px] text-primary dark:text-sky-400" />
                                  <span>{formatBiometricId(emp.biometric_user_id, emp.branches?.name)}</span>
                                </span>
                              </div>
                            ) : null}
                            <p className="text-[10px] text-muted-foreground mt-0.5 truncate">{emp?.role || emp?.department || $ui("Staff")}</p>
                          </div>
                        </div>
                      </td>

                      {/* Type & Period */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="font-bold text-foreground block">{r.overtime_type}</span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-primary dark:text-sky-300 bg-indigo-50/70 dark:bg-indigo-950/50 px-2 py-0.5 rounded-md mt-0.5">
                          <i className="ri-timer-line text-xs" /> {r.overtime_hours}{$ui("Hours")}</span>
                      </td>

                      {/* Dates */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="font-semibold text-foreground block">{r.from_date}</span>
                        {r.to_date !== r.from_date && <span className="text-[10px] text-muted-foreground">{$ui("to")}{" "}{r.to_date}</span>}
                      </td>

                      {/* Time In / Out */}
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-foreground bg-muted px-2.5 py-1 rounded-lg border border-border">
                          <span>{formatTime(r.time_in)}</span>
                          <span className="text-muted-foreground">→</span>
                          <span>{formatTime(r.time_out)}</span>
                        </div>
                        {r.break_minutes > 0 && (
                          <span className="block text-[10px] text-muted-foreground mt-0.5">{$ui("Break:")}{" "}{r.break_minutes}m</span>
                        )}
                      </td>

                      {/* Reason & Remark */}
                      <td className="px-4 py-3.5 max-w-xs">
                        <p className="font-medium text-foreground line-clamp-2">{r.reason}</p>
                        {r.remark && <p className="text-[10px] text-muted-foreground italic truncate mt-0.5">"{r.remark}"</p>}
                      </td>

                      {/* Attachment */}
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        {r.attachment_url ? (
                          <a
                            href={r.attachment_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 font-bold text-[11px] hover:bg-emerald-100 transition-colors"
                          >
                            <i className="ri-file-download-line text-xs" />
                            <span>{r.attachment_name || $ui("File")}</span>
                          </a>
                        ) : (
                          <span className="text-gray-300 dark:text-foreground">—</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${cfg.bg} ${cfg.text} border ${cfg.border}`}>
                          <i className={cfg.icon} />
                          <span>{$ui(cfg.label)}</span>
                        </span>
                        {r.status === "approved" && r.approved_at && (
                          <p className="text-[10px] text-muted-foreground mt-0.5">
                            {new Date(r.approved_at).toLocaleDateString()}
                          </p>
                        )}
                        {r.status === "rejected" && r.rejection_reason && (
                          <p className="text-[10px] text-rose-400 italic mt-0.5 max-w-[120px] truncate" title={r.rejection_reason}>
                            {r.rejection_reason}
                          </p>
                        )}
                      </td>

                      {/* Actions */}
                      {canManage && (
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {r.status === "pending" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onApprove(r.id)}
                                  className="p-1.5 hover:bg-emerald-50 text-muted-foreground hover:text-emerald-600 rounded-lg transition-colors cursor-pointer"
                                  title={$ui("Approve Overtime")}
                                >
                                  <i className="ri-checkbox-circle-line text-base" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onReject(r.id)}
                                  className="p-1.5 hover:bg-rose-50 text-muted-foreground hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                                  title={$ui("Reject Overtime")}
                                >
                                  <i className="ri-close-circle-line text-base" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => onDelete(r.id)}
                              className="p-1.5 hover:bg-accent text-muted-foreground hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                              title={$ui("Delete Record")}
                            >
                              <i className="ri-delete-bin-line text-sm" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
});
