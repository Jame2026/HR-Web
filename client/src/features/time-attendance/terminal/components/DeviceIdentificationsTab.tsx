import React, { useState } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "@/components/Toast";
import type { TerminalEmployee } from "../types";

interface DeviceIdentificationsTabProps {
  employees: TerminalEmployee[];
  loading: boolean;
  onRefresh: () => void;
}

export function DeviceIdentificationsTab({
  employees,
  loading,
  onRefresh,
}: DeviceIdentificationsTabProps) {
  const [editingEmp, setEditingEmp] = useState<TerminalEmployee | null>(null);
  const [editPin, setEditPin] = useState("");
  const [saving, setSaving] = useState(false);

  const handleOpenEdit = (emp: TerminalEmployee) => {
    setEditingEmp(emp);
    setEditPin(emp.biometric_user_id || "");
  };

  const handleSavePin = async () => {
    if (!editingEmp) return;
    setSaving(true);
    try {
      const trimmed = editPin.trim();
      const { error } = await supabase
        .from("employees")
        .update({ biometric_user_id: trimmed || null })
        .eq("id", editingEmp.id);

      if (error) throw error;
      toast("Saved", `Biometric PIN updated for ${editingEmp.first_name}`, "success");
      setEditingEmp(null);
      onRefresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update PIN";
      toast("Error", msg, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200/80 dark:border-slate-800 overflow-hidden shadow-2xs">
        <div className="p-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <i className="ri-smartphone-line text-[#253C7D] dark:text-[#29ABE2] text-base" />
              Biometric Identification Credentials
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Terminal User IDs, verification modes, RFID card numbers, and device privilege levels
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 dark:bg-slate-800/60 text-gray-500 dark:text-slate-400 font-semibold border-b border-gray-200/80 dark:border-slate-800">
              <tr>
                <th className="py-1.5 px-2 w-9 text-center text-[11px]">No.</th>
                <th className="py-1.5 px-2 text-[11px]">Biometric ID</th>
                <th className="py-1.5 px-2 text-[11px]">Employee Name</th>
                <th className="py-1.5 px-2 text-[11px]">Verification Modes</th>
                <th className="py-1.5 px-2 text-[11px]">Terminal Privilege</th>
                <th className="py-1.5 px-2 text-[11px]">BU Location</th>
                <th className="py-1.5 px-2 text-[11px] text-right">Edit ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
              {loading && employees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 px-3 text-center text-gray-400">
                    <i className="ri-loader-4-line animate-spin text-lg mr-2" />
                    Loading identification records...
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 px-3 text-center text-gray-400 italic">
                    No employee identification records found.
                  </td>
                </tr>
              ) : (
                employees.map((emp, index) => {
                  const fullName = `${emp.last_name || ""} ${emp.first_name || ""}`.trim();
                  const hasPin = Boolean(emp.biometric_user_id);

                  return (
                    <tr
                      key={emp.id}
                      className="hover:bg-gray-50/50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Sequence No. */}
                      <td className="py-1 px-2 text-center font-medium text-gray-400 dark:text-slate-400 select-none text-[11px]">
                        {index + 1}
                      </td>

                      {/* Biometric ID */}
                      <td className="py-1 px-2 font-mono">
                        {hasPin ? (
                          <span className="font-bold text-gray-900 dark:text-white px-1.5 py-0 rounded bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-[11px]">
                            {emp.biometric_user_id}
                          </span>
                        ) : (
                          <span className="text-amber-500 text-[11px] italic">Unassigned</span>
                        )}
                      </td>

                      {/* Employee Name */}
                      <td className="py-1 px-2">
                        <div className="font-semibold text-gray-900 dark:text-white text-[11px] leading-tight">
                          {fullName}
                        </div>
                        <div className="text-[9px] text-gray-400 leading-none">
                          {emp.employee_code || emp.email}
                        </div>
                      </td>

                      {/* Verification modes available */}
                      <td className="py-1 px-2">
                        <div className="flex items-center gap-1 flex-wrap">
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold px-1.5 py-0 rounded bg-blue-50 text-[#253C7D] dark:bg-slate-800 dark:text-sky-300">
                            <i className="ri-fingerprint-line text-[10px]" />
                            Fingerprint
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold px-1.5 py-0 rounded bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            <i className="ri-lock-password-line text-[10px]" />
                            PIN
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold px-1.5 py-0 rounded bg-purple-50 text-purple-700 dark:bg-slate-800 dark:text-purple-300">
                            <i className="ri-rfid-line text-[10px]" />
                            RFID Card
                          </span>
                        </div>
                      </td>

                      {/* Terminal Privilege */}
                      <td className="py-1 px-2">
                        <span className="inline-flex items-center text-[9px] font-bold px-1.5 py-0 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          Normal User (Pri=0)
                        </span>
                      </td>

                      {/* Branch */}
                      <td className="py-1 px-2 text-gray-600 dark:text-slate-300 text-[11px]">
                        {emp.branches?.name || "Main BU"}
                      </td>

                      {/* Edit */}
                      <td className="py-1 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(emp)}
                          className="px-1.5 py-0.5 text-[11px] h-5 inline-flex items-center text-[#253C7D] dark:text-[#29ABE2] hover:bg-blue-50 dark:hover:bg-slate-800 rounded font-semibold transition-colors cursor-pointer border border-[#253C7D]/20 dark:border-[#29ABE2]/30"
                        >
                          <i className="ri-edit-line mr-0.5 text-[10px]" />
                          Change PIN
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer with Total Count */}
        <div className="flex items-center justify-between px-3 py-2 border-t border-gray-100 dark:border-slate-800 text-[11px] text-gray-500 dark:text-slate-400 bg-white dark:bg-slate-900">
          <span>
            Total Employees: <strong className="text-gray-800 dark:text-slate-200">{employees.length}</strong>
          </span>

          <span className="text-[10px] text-gray-400">
            Assigned Biometric ID: <strong className="text-gray-700 dark:text-slate-300">{employees.filter((e) => Boolean(e.biometric_user_id)).length}</strong> / {employees.length}
          </span>
        </div>
      </div>

      {/* Edit PIN Modal */}
      {editingEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 shadow-xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-slate-800">
              <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                Edit Biometric PIN
              </h4>
              <button
                type="button"
                onClick={() => setEditingEmp(null)}
                className="w-6 h-6 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <i className="ri-close-line" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <p className="text-gray-500 font-medium">Employee:</p>
                <p className="font-bold text-gray-900 dark:text-white text-sm">
                  {editingEmp.first_name} {editingEmp.last_name}
                </p>
                <p className="text-[11px] text-gray-400">{editingEmp.employee_code}</p>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 dark:text-slate-300 mb-1">
                  Biometric User ID (PIN on Terminal):
                </label>
                <input
                  type="text"
                  value={editPin}
                  onChange={(e) => setEditPin(e.target.value)}
                  placeholder="e.g. 001, 102"
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-slate-700 font-mono text-sm bg-gray-50 dark:bg-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#253C7D]"
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  Unique number entered on the machine keypad or mapped to biometric fingerprint punches.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditingEmp(null)}
                className="px-3 py-1.5 text-xs text-gray-600 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSavePin}
                disabled={saving}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-[#253C7D] hover:bg-[#1E3166] dark:bg-[#29ABE2] dark:text-slate-950 rounded-lg shadow-sm cursor-pointer disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save PIN"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

