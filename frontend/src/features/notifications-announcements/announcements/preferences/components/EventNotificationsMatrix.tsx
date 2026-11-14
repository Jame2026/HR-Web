import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { notificationKeys, EVENT_LABELS } from "../notificationSettings";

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
  const $ui = useAppUiText();
  return (
    <div className="bg-white border border-border rounded-2xl p-6 shadow-2xs space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-foreground">{$ui("Event Notifications")}</h3>
        </div>
        {hasChanges(notifKeys) && (
          <button
            onClick={saveAllNotifications}
            disabled={saving}
            className="px-4 py-2 bg-primary dark:bg-blue-600 hover:bg-primary/90 text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {saving ? $ui("Saving Changes...") : $ui("Save Changes")}
          </button>
        )}
      </div>

      <div className="border border-border rounded-xl overflow-hidden divide-y divide-border">
        <div className="grid grid-cols-12 bg-muted px-4 py-2.5 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
          <span className="col-span-8">{$ui("Event Trigger")}</span>
          <span className="col-span-2 text-center">{$ui("Email")}</span>
          <span className="col-span-2 text-center">{$ui("Push / In-App")}</span>
        </div>
        {EVENT_LABELS.map((label) => {
          const emailKey = notificationKeys.find((n) => n.label === label && n.channel === "email")?.key || "";
          const pushKey = notificationKeys.find((n) => n.label === label && n.channel === "push")?.key || "";
          return (
            <div
              key={label}
              className="grid grid-cols-12 px-4 py-3 items-center hover:bg-accent transition-colors"
            >
              <span className="col-span-8 text-xs font-semibold text-foreground">{$ui(label)}</span>
              <div className="col-span-2 flex justify-center">
                <input
                  type="checkbox"
                  checked={getVal(emailKey) === "true"}
                  onChange={(e) => updateValue(emailKey, String(e.target.checked))}
                  className="w-4 h-4 rounded border-input text-primary accent-primary cursor-pointer"
                />
              </div>
              <div className="col-span-2 flex justify-center">
                <input
                  type="checkbox"
                  checked={getVal(pushKey) === "true"}
                  onChange={(e) => updateValue(pushKey, String(e.target.checked))}
                  className="w-4 h-4 rounded border-input text-primary accent-primary cursor-pointer"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Attendance frequency policy */}
      <div className="pt-2 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-bold text-foreground">{$ui("Attendance Alerts Filter")}</span>
        <select
          value={getVal("attendance_notify_scope") || "exceptions"}
          onChange={(e) => updateValue("attendance_notify_scope", e.target.value)}
          className="px-3 py-2 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:outline-none focus:border-primary cursor-pointer"
        >
          <option value="exceptions">{$ui("Only late check-ins & early check-outs")}</option>
          <option value="all">{$ui("Every check-in and check-out")}</option>
        </select>
      </div>
    </div>
  );
};
