import React from "react";
import { notificationKeys, EVENT_LABELS } from "@/features/system-admin-audit";

interface EventNotificationsMatrixProps {
  getVal: (key: string) => string;
  updateValue: (key: string, value: string) => void;
  hasChanges: (keys: string[]) => boolean;
  saveAllNotifications: () => Promise<void>;
  saving: boolean;
  notifKeys: string[];
}

export const EventNotificationsMatrix: React.FC<EventNotificationsMatrixProps> = ({
  getVal,
  updateValue,
  hasChanges,
  saveAllNotifications,
  saving,
  notifKeys,
}) => {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-2xs space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Event Notifications</h3>
        </div>
        {hasChanges(notifKeys) && (
          <button
            onClick={saveAllNotifications}
            disabled={saving}
            className="px-4 py-2 bg-[#253C7D] dark:bg-blue-600 hover:bg-[#1d3064] text-white text-xs font-bold rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Saving Changes..." : "Save Changes"}
          </button>
        )}
      </div>

      <div className="border border-slate-200/70 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
        <div className="grid grid-cols-12 bg-slate-50/90 dark:bg-slate-800/80 px-4 py-2.5 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          <span className="col-span-8">Event Trigger</span>
          <span className="col-span-2 text-center">Email</span>
          <span className="col-span-2 text-center">Push / In-App</span>
        </div>
        {EVENT_LABELS.map((label) => {
          const emailKey = notificationKeys.find((n) => n.label === label && n.channel === "email")?.key || "";
          const pushKey = notificationKeys.find((n) => n.label === label && n.channel === "push")?.key || "";
          return (
            <div
              key={label}
              className="grid grid-cols-12 px-4 py-3 items-center hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors"
            >
              <span className="col-span-8 text-xs font-semibold text-slate-800 dark:text-slate-200">{label}</span>
              <div className="col-span-2 flex justify-center">
                <input
                  type="checkbox"
                  checked={getVal(emailKey) === "true"}
                  onChange={(e) => updateValue(emailKey, String(e.target.checked))}
                  className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-[#253C7D] accent-[#253C7D] cursor-pointer"
                />
              </div>
              <div className="col-span-2 flex justify-center">
                <input
                  type="checkbox"
                  checked={getVal(pushKey) === "true"}
                  onChange={(e) => updateValue(pushKey, String(e.target.checked))}
                  className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-[#253C7D] accent-[#253C7D] cursor-pointer"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Attendance frequency policy */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Attendance Alerts Filter</span>
        <select
          value={getVal("attendance_notify_scope") || "exceptions"}
          onChange={(e) => updateValue("attendance_notify_scope", e.target.value)}
          className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#253C7D] cursor-pointer"
        >
          <option value="exceptions">Only late check-ins &amp; early check-outs</option>
          <option value="all">Every check-in and check-out</option>
        </select>
      </div>
    </div>
  );
};
