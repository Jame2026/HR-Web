import React, { useState } from "react";
import type { TerminalDevice, MigrationLog } from "../types";

interface DeviceMigrationTabProps {
  devices: TerminalDevice[];
  migrationLogs: MigrationLog[];
  migrating: boolean;
  onMigrate: (payload: {
    sourceDeviceId: string;
    targetDeviceId: string;
    deleteFromSource: boolean;
  }) => void;
}

export function DeviceMigrationTab({
  devices,
  migrationLogs,
  migrating,
  onMigrate,
}: DeviceMigrationTabProps) {
  const [sourceId, setSourceId] = useState(devices[0]?.id || "");
  const [targetId, setTargetId] = useState(devices[1]?.id || devices[0]?.id || "");
  const [deleteFromSource, setDeleteFromSource] = useState(false);

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceId || !targetId) return;
    onMigrate({
      sourceDeviceId: sourceId,
      targetDeviceId: targetId,
      deleteFromSource,
    });
  };

  return (
    <div className="space-y-6">
      {/* Migration Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200/80 dark:border-slate-800 p-5 shadow-2xs">
        <div className="max-w-2xl mb-6">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-slate-800 text-[#253C7D] dark:text-[#29ABE2] flex items-center justify-center">
              <i className="ri-arrow-left-right-line text-lg" />
            </div>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              Device Data Migration Utility
            </h3>
          </div>
          <p className="text-xs text-gray-500 dark:text-slate-400">
            Transfer all employee profiles, PINs, card IDs, and biometric enrollment data from one terminal to another.
            Commands will be queued into the cloud ADMS push service for automatic hardware download.
          </p>
        </div>

        {devices.length < 2 ? (
          <div className="p-6 rounded-xl border border-dashed border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 text-center">
            <i className="ri-information-line text-xl text-amber-600 mb-1" />
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
              At least 2 terminals are required to perform a device migration.
            </p>
            <p className="text-[11px] text-amber-600/80 mt-0.5">
              Please register additional biometric terminals under the &ldquo;Devices&rdquo; tab first.
            </p>
          </div>
        ) : (
          <form onSubmit={handleStart} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Source Device */}
              <div className="p-4 rounded-xl border border-gray-200/90 dark:border-slate-800 bg-gray-50/50 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-700 dark:text-slate-200 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-500" />
                    Source Terminal (From):
                  </span>
                  <span className="text-[10px] text-gray-400">Existing Data</span>
                </div>
                <select
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 dark:text-white font-medium focus:outline-none focus:ring-1 focus:ring-[#253C7D] cursor-pointer"
                >
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.device_name} (SN: {d.device_serial})
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-gray-400">
                  Active employee PINs and profiles will be read from this device&apos;s location.
                </p>
              </div>

              {/* Destination Device */}
              <div className="p-4 rounded-xl border border-gray-200/90 dark:border-slate-800 bg-gray-50/50 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-700 dark:text-slate-200 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    Target Terminal (To):
                  </span>
                  <span className="text-[10px] text-gray-400">Destination</span>
                </div>
                <select
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 dark:text-white font-medium focus:outline-none focus:ring-1 focus:ring-[#253C7D] cursor-pointer"
                >
                  {devices.map((d) => (
                    <option key={d.id} value={d.id} disabled={d.id === sourceId}>
                      {d.device_name} (SN: {d.device_serial}) {d.id === sourceId ? "— (Source)" : ""}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-gray-400">
                  Target device that will receive and store all migrated users.
                </p>
              </div>
            </div>

            {/* Migration Options */}
            <div className="p-4 rounded-xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <h4 className="text-xs font-bold text-gray-800 dark:text-slate-200">
                Migration Settings &amp; Cleanup:
              </h4>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deleteFromSource}
                  onChange={(e) => setDeleteFromSource(e.target.checked)}
                  className="rounded border-gray-300 text-[#253C7D] focus:ring-0 mt-0.5"
                />
                <div>
                  <span className="text-xs font-semibold text-gray-800 dark:text-slate-200">
                    Delete users from source terminal after migration (Device Replacement Mode)
                  </span>
                  <p className="text-[11px] text-gray-400">
                    Enable this when retiring an old hardware terminal. Sends `DATA DELETE USERINFO` to source.
                  </p>
                </div>
              </label>
            </div>

            {/* Submit */}
            <div className="flex items-center justify-end">
              <button
                type="submit"
                disabled={migrating || sourceId === targetId}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-[#253C7D] hover:bg-[#1E3166] dark:bg-[#29ABE2] dark:hover:bg-[#2092c4] dark:text-slate-950 rounded-lg shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-2"
              >
                <i className={migrating ? "ri-loader-4-line animate-spin text-sm" : "ri-arrow-left-right-line text-sm"} />
                <span>{migrating ? "Executing Migration..." : "Start Migration"}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Migration History */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200/80 dark:border-slate-800 overflow-hidden shadow-2xs">
        <div className="p-4 border-b border-gray-100 dark:border-slate-800">
          <h4 className="text-xs font-bold text-gray-800 dark:text-slate-200 flex items-center gap-2">
            <i className="ri-history-line text-gray-400" />
            Recent Migration History
          </h4>
        </div>

        {migrationLogs.length === 0 ? (
          <p className="text-xs text-gray-400 italic text-center py-6">
            No terminal migrations recorded yet. Completed migrations will be listed here.
          </p>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-slate-800 text-xs">
            {migrationLogs.map((log) => (
              <div key={log.id} className="p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-slate-800 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <i className="ri-check-line text-sm" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 dark:text-white">
                      {log.source_name} &rarr; {log.target_name}
                    </p>
                    <p className="text-[10px] text-gray-400">
                      SN {log.source_serial} to SN {log.target_serial} · {log.user_count} users migrated
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Completed
                  </span>
                  <p className="text-[10px] text-gray-400 mt-0.5">
                    {new Date(log.timestamp).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

