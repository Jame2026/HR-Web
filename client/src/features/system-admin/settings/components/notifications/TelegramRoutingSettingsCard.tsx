import React, { useState } from "react";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { sendTelegramMessage } from "@/lib/telegramNotify";
import { getSystemSettings, saveSystemSettings } from "@/features/system-admin/settings/services/systemSettingsApi";

interface TelegramRoutingSettingsCardProps {
  getVal: (key: string) => string;
  updateValue: (key: string, value: string) => void;
  hasChanges: (keys: string[]) => boolean;
  saveAllNotifications: () => Promise<void>;
  saving: boolean;
  telegramKeys: string[];
}

export const TelegramRoutingSettingsCard: React.FC<TelegramRoutingSettingsCardProps> = ({
  getVal,
  updateValue,
  hasChanges,
  saveAllNotifications,
  saving,
  telegramKeys,
}) => {
  const [testingNotifTelegram, setTestingNotifTelegram] = useState(false);
  const [testingOtpTelegram, setTestingOtpTelegram] = useState(false);
  const [testingDeviceTelegram, setTestingDeviceTelegram] = useState(false);
  const [togglingTelegramOtp, setTogglingTelegramOtp] = useState(false);

  const handleToggleTelegramOtp = async (enabled: boolean) => {
    const val = enabled ? "true" : "false";
    updateValue("telegram_otp_enabled", val);
    setTogglingTelegramOtp(true);
    try {
      const { error } = await saveSystemSettings([{
            key: "telegram_otp_enabled",
            value: val,
            type: "boolean",
            updated_at: new Date().toISOString(),
          }]);

      if (error) throw error;

      toast(
        enabled ? "Telegram OTP Enabled" : "Telegram OTP Disabled",
        enabled
          ? "Employees signing in with a phone number will receive a 6-digit code via Telegram bot."
          : "Phone number OTP is now OFF. Employees signing in with a phone number will log in directly without OTP.",
        "success"
      );

      logActivity({
        module: "settings",
        action: "updated",
        entityType: "system_setting",
        entityId: null,
        actorName: "Admin",
        actorRole: "admin",
        description: `Phone Number OTP via Telegram Bot ${enabled ? "enabled" : "disabled"}`,
      });
    } catch (err: any) {
      updateValue("telegram_otp_enabled", enabled ? "false" : "true");
      toast("Error", err?.message || "Failed to update Telegram OTP setting.", "error");
    } finally {
      setTogglingTelegramOtp(false);
    }
  };

  const handleTestNotifications = async () => {
    setTestingNotifTelegram(true);
    try {
      const chatId = getVal("telegram_notifications_chat_id") || undefined;
      await sendTelegramMessage(
        "📢 <b>HRM_OPS Notifications Test</b>\n\nUser action notifications (attendance, leave requests, employee updates, meeting rooms, etc.) are connected successfully!",
        undefined,
        chatId
      );
      toast("Sent", "Test notification posted to the Notifications Telegram group.", "success");
    } catch (err: any) {
      toast(
        "Error",
        err?.message || "Failed to send Telegram test message. Make sure the bot is in the group and /set_notifications has been run.",
        "error"
      );
    } finally {
      setTestingNotifTelegram(false);
    }
  };

  const handleTestOtp = async () => {
    setTestingOtpTelegram(true);
    try {
      const chatId = getVal("telegram_otp_chat_id") || "-5356924617";
      await sendTelegramMessage(
        "🔐 <b>HRMsystem OTP Test</b>\n\nThis group is configured exclusively for login OTP codes.\nYour test verification code is: <code>123456</code>",
        undefined,
        chatId
      );
      toast("Sent", "Test OTP posted to the OTP Telegram group.", "success");
    } catch (err: any) {
      toast(
        "Error",
        err?.message || "Failed to send test OTP to Telegram group.",
        "error"
      );
    } finally {
      setTestingOtpTelegram(false);
    }
  };

  const handleTestDeviceAlert = async () => {
    setTestingDeviceTelegram(true);
    try {
      const chatId = getVal("telegram_notifications_chat_id") || undefined;
      const threshold = getVal("biometric_offline_threshold_minutes") || "60";
      await sendTelegramMessage(
        `⚠️ <b>Biometric Device Offline Alert (TEST)</b>\n\n📍 <b>Location / Branch:</b> Kampong Thom (Pinex Agro)\n📟 <b>Device:</b> MB460 Plus - Kampong Thom (<code>TTQ5255000213</code>)\n🕒 <b>Last Heartbeat:</b> ${threshold} mins ago\n\n🔴 <b>Action Required:</b>\n• Check power to the ZKTeco terminal and 4G router.\n• Verify the Huawei router has 4G SIM mobile credit/data.\n• Ensure the Ethernet cable is connected tightly.\n\n💡 <i>This is a test notification. Real alerts fire automatically when a machine stops heartbeating for >${threshold} mins during working hours (06:00 – 19:00).</i>`,
        undefined,
        chatId
      );
      toast("Sent", "Test device alert posted to the Notifications Telegram group.", "success");
    } catch (err: any) {
      toast(
        "Error",
        err?.message || "Failed to send Telegram test alert.",
        "error"
      );
    } finally {
      setTestingDeviceTelegram(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-2xs space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-[#229ED9] flex items-center justify-center text-lg shrink-0">
            <i className="ri-telegram-fill" />
          </span>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Telegram Bot &amp; Group Routing</h3>
        </div>
        <div className="flex items-center gap-2">
          {hasChanges(telegramKeys) && (
            <button
              type="button"
              onClick={saveAllNotifications}
              disabled={saving}
              className="px-3.5 py-1.5 bg-[#253C7D] dark:bg-blue-600 hover:bg-[#1d3064] text-white text-xs font-bold rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
            >
              <i className="ri-save-line" />
              <span>{saving ? "Saving..." : "Save Telegram Settings"}</span>
            </button>
          )}
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
            <input
              type="checkbox"
              checked={getVal("telegram_notify_enabled") === "true"}
              onChange={(e) => updateValue("telegram_notify_enabled", String(e.target.checked))}
              className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-[#253C7D] accent-[#253C7D] cursor-pointer"
            />
            <span>System Alerts</span>
          </label>
        </div>
      </div>

      <div className="space-y-4">
        {/* Channel 1: Action Notifications Group */}
        <div className="p-4 bg-slate-50/70 dark:bg-slate-800/40 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                User Actions &amp; System Notifications Group
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
                HRM_OPS_Notifications
              </span>
            </div>
            <button
              type="button"
              onClick={handleTestNotifications}
              disabled={testingNotifTelegram || getVal("telegram_notify_enabled") !== "true"}
              className="px-3 py-1 bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
            >
              <i className="ri-send-plane-line text-xs text-[#253C7D] dark:text-blue-400" />
              <span>{testingNotifTelegram ? "Sending..." : "Test Group Alert"}</span>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Telegram Group Chat ID (e.g. -5314130569)"
              value={getVal("telegram_notifications_chat_id")}
              onChange={(e) => updateValue("telegram_notifications_chat_id", e.target.value.trim())}
              className="flex-1 px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#253C7D]"
            />
          </div>
        </div>

        {/* Channel 2: OTP Group */}
        <div className="p-4 bg-slate-50/70 dark:bg-slate-800/40 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Phone Number OTP via Telegram Bot
              </span>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                  getVal("telegram_otp_enabled") !== "false"
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900"
                    : "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border-rose-200 dark:border-rose-900"
                }`}
              >
                {getVal("telegram_otp_enabled") !== "false" ? "Enabled" : "Disabled"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <label className={`flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer bg-white dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs ${togglingTelegramOtp ? "opacity-60 pointer-events-none" : ""}`}>
                <input
                  type="checkbox"
                  disabled={togglingTelegramOtp}
                  checked={getVal("telegram_otp_enabled") !== "false"}
                  onChange={(e) => handleToggleTelegramOtp(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-[#253C7D] accent-[#253C7D] cursor-pointer"
                />
                <span>{togglingTelegramOtp ? "Saving..." : getVal("telegram_otp_enabled") !== "false" ? "Enabled" : "Disabled"}</span>
              </label>

              <button
                type="button"
                onClick={handleTestOtp}
                disabled={testingOtpTelegram || getVal("telegram_otp_enabled") === "false"}
                className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
              >
                <i className="ri-key-2-line text-xs text-amber-600" />
                <span>{testingOtpTelegram ? "Sending..." : "Test OTP Code"}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="OTP Telegram Group ID (e.g. -5356924617)"
              value={getVal("telegram_otp_chat_id") || "-5356924617"}
              onChange={(e) => updateValue("telegram_otp_chat_id", e.target.value.trim())}
              disabled={getVal("telegram_otp_enabled") === "false"}
              className="flex-1 px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#253C7D] disabled:opacity-50"
            />
          </div>
        </div>

        {/* Channel 3: Biometric Terminal Inactive Watcher */}
        <div className="p-4 bg-slate-50/70 dark:bg-slate-800/40 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Biometric Terminal Offline Monitoring
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900">
                ZKTeco ADMS
              </span>
            </div>
            <button
              type="button"
              onClick={handleTestDeviceAlert}
              disabled={testingDeviceTelegram || getVal("telegram_notify_enabled") !== "true"}
              className="px-3 py-1 bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
            >
              <i className="ri-hard-drive-2-line text-xs text-emerald-600" />
              <span>{testingDeviceTelegram ? "Sending..." : "Test Device Offline Alert"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
              <input
                type="checkbox"
                checked={getVal("biometric_offline_alert_enabled") !== "false"}
                onChange={(e) => updateValue("biometric_offline_alert_enabled", String(e.target.checked))}
                className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-[#253C7D] accent-[#253C7D] cursor-pointer"
              />
              <span>Enable Terminal Offline Telegram Alerts</span>
            </label>

            <div className="flex items-center gap-2 bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
              <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">Alert after inactive:</span>
              <select
                value={getVal("biometric_offline_threshold_minutes") || "60"}
                onChange={(e) => updateValue("biometric_offline_threshold_minutes", e.target.value)}
                className="flex-1 bg-transparent text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
              >
                <option value="30">30 minutes</option>
                <option value="45">45 minutes</option>
                <option value="60">60 minutes (Standard)</option>
                <option value="90">90 minutes</option>
                <option value="120">120 minutes (2h)</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
