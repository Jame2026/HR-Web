import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useState } from "react";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { sendTelegramMessage } from "@/lib/telegramNotify";
import { saveSystemSettings } from "@/shared/lib/systemSettingsClient";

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
  const $ui = useAppUiText();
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
          }]);

      if (error) throw error;

      toast(
        enabled ? appUiText("Telegram OTP Enabled") : appUiText("Telegram OTP Disabled"),
        enabled
          ? appUiText("Employees signing in with a phone number will receive a 6-digit code via Telegram bot.")
          : appUiText("Phone number OTP is now OFF. Employees signing in with a phone number will log in directly without OTP."),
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
      toast(appUiText("Error"), err?.message || appUiText("Failed to update Telegram OTP setting."), "error");
    } finally {
      setTogglingTelegramOtp(false);
    }
  };

  const handleTestNotifications = async () => {
    setTestingNotifTelegram(true);
    try {
      const chatId = getVal("telegram_notifications_chat_id") || undefined;
      await sendTelegramMessage(
        "ðŸ“¢ <b>HRM_OPS Notifications Test</b>\n\nUser action notifications (attendance, leave requests, employee updates, meeting rooms, etc.) are connected successfully!",
        undefined,
        chatId
      );
      toast(appUiText("Sent"), appUiText("Test notification posted to the Notifications Telegram group."), "success");
    } catch (err: any) {
      toast(
        appUiText("Error"),
        err?.message || appUiText("Failed to send Telegram test message. Make sure the bot is in the group and /set_notifications has been run."),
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
        "ðŸ” <b>HRMsystem OTP Test</b>\n\nThis group is configured exclusively for login OTP codes.\nYour test verification code is: <code>123456</code>",
        undefined,
        chatId
      );
      toast(appUiText("Sent"), appUiText("Test OTP posted to the OTP Telegram group."), "success");
    } catch (err: any) {
      toast(
        appUiText("Error"),
        err?.message || appUiText("Failed to send test OTP to Telegram group."),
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
        `âš ï¸ <b>Biometric Device Offline Alert (TEST)</b>\n\nðŸ“ <b>Location / Branch:</b> Kampong Thom (Pinex Agro)\nðŸ“Ÿ <b>Device:</b> MB460 Plus - Kampong Thom (<code>TTQ5255000213</code>)\nðŸ•’ <b>Last Heartbeat:</b> ${threshold} mins ago\n\nðŸ”´ <b>Action Required:</b>\nâ€¢ Check power to the ZKTeco terminal and 4G router.\nâ€¢ Verify the Huawei router has 4G SIM mobile credit/data.\nâ€¢ Ensure the Ethernet cable is connected tightly.\n\nðŸ’¡ <i>This is a test notification. Real alerts fire automatically when a machine stops heartbeating for >${threshold} mins during working hours (06:00 â€“ 19:00).</i>`,
        undefined,
        chatId
      );
      toast(appUiText("Sent"), appUiText("Test device alert posted to the Notifications Telegram group."), "success");
    } catch (err: any) {
      toast(
        appUiText("Error"),
        err?.message || appUiText("Failed to send Telegram test alert."),
        "error"
      );
    } finally {
      setTestingDeviceTelegram(false);
    }
  };

  return (
    <div className="bg-white border border-border rounded-2xl p-6 shadow-2xs space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-[#229ED9] flex items-center justify-center text-lg shrink-0">
            <i className="ri-telegram-fill" />
          </span>
          <h3 className="text-sm font-bold text-foreground">{$ui("Telegram Bot & Group Routing")}</h3>
        </div>
        <div className="flex items-center gap-2">
          {hasChanges(telegramKeys) && (
            <button
              type="button"
              onClick={saveAllNotifications}
              disabled={saving}
              className="px-3.5 py-1.5 bg-primary dark:bg-blue-600 hover:bg-primary/90 text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
            >
              <i className="ri-save-line" />
              <span>{saving ? $ui("Saving...") : $ui("Save Telegram Settings")}</span>
            </button>
          )}
          <label className="flex items-center gap-2 text-xs font-bold text-foreground cursor-pointer bg-muted px-3 py-1.5 rounded-xl border border-border">
            <input
              type="checkbox"
              checked={getVal("telegram_notify_enabled") === "true"}
              onChange={(e) => updateValue("telegram_notify_enabled", String(e.target.checked))}
              className="w-4 h-4 rounded border-input text-primary accent-primary cursor-pointer"
            />
            <span>{$ui("System Alerts")}</span>
          </label>
        </div>
      </div>

      <div className="space-y-4">
        {/* Channel 1: Action Notifications Group */}
        <div className="p-4 bg-muted rounded-xl border border-border space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-foreground">{$ui("User Actions & System Notifications Group")}</span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-900">{$ui("HRM_OPS_Notifications")}</span>
            </div>
            <button
              type="button"
              onClick={handleTestNotifications}
              disabled={testingNotifTelegram || getVal("telegram_notify_enabled") !== "true"}
              className="px-3 py-1 bg-white hover:bg-accent text-foreground text-xs font-bold rounded-lg border border-border shadow-2xs transition-colors disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
            >
              <i className="ri-send-plane-line text-xs text-primary dark:text-blue-400" />
              <span>{testingNotifTelegram ? $ui("Sending...") : $ui("Test Group Alert")}</span>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder={$ui("Telegram Group Chat ID (e.g. -5314130569)")}
              value={getVal("telegram_notifications_chat_id")}
              onChange={(e) => updateValue("telegram_notifications_chat_id", e.target.value.trim())}
              className="flex-1 px-3.5 py-2 bg-white border border-border rounded-xl text-xs font-mono text-foreground focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Channel 2: OTP Group */}
        <div className="p-4 bg-muted rounded-xl border border-border space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-foreground">{$ui("Phone Number OTP via Telegram Bot")}</span>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                  getVal("telegram_otp_enabled") !== "false"
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900"
                    : "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border-rose-200 dark:border-rose-900"
                }`}
              >
                {getVal("telegram_otp_enabled") !== "false" ? $ui("Enabled") : $ui("Disabled")}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <label className={`flex items-center gap-2 text-xs font-bold text-foreground cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-border shadow-2xs ${togglingTelegramOtp ? "opacity-60 pointer-events-none" : ""}`}>
                <input
                  type="checkbox"
                  disabled={togglingTelegramOtp}
                  checked={getVal("telegram_otp_enabled") !== "false"}
                  onChange={(e) => handleToggleTelegramOtp(e.target.checked)}
                  className="w-4 h-4 rounded border-input text-primary accent-primary cursor-pointer"
                />
                <span>{togglingTelegramOtp ? $ui("Saving...") : getVal("telegram_otp_enabled") !== "false" ? $ui("Enabled") : $ui("Disabled")}</span>
              </label>

              <button
                type="button"
                onClick={handleTestOtp}
                disabled={testingOtpTelegram || getVal("telegram_otp_enabled") === "false"}
                className="px-3 py-1.5 bg-white hover:bg-accent text-foreground text-xs font-bold rounded-lg border border-border shadow-2xs transition-colors disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
              >
                <i className="ri-key-2-line text-xs text-amber-600" />
                <span>{testingOtpTelegram ? $ui("Sending...") : $ui("Test OTP Code")}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder={$ui("OTP Telegram Group ID (e.g. -5356924617)")}
              value={getVal("telegram_otp_chat_id") || "-5356924617"}
              onChange={(e) => updateValue("telegram_otp_chat_id", e.target.value.trim())}
              disabled={getVal("telegram_otp_enabled") === "false"}
              className="flex-1 px-3.5 py-2 bg-white border border-border rounded-xl text-xs font-mono text-foreground focus:outline-none focus:border-primary disabled:opacity-50"
            />
          </div>
        </div>

        {/* Channel 3: Biometric Terminal Inactive Watcher */}
        <div className="p-4 bg-muted rounded-xl border border-border space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-foreground">{$ui("Biometric Terminal Offline Monitoring")}</span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900">{$ui("ZKTeco ADMS")}</span>
            </div>
            <button
              type="button"
              onClick={handleTestDeviceAlert}
              disabled={testingDeviceTelegram || getVal("telegram_notify_enabled") !== "true"}
              className="px-3 py-1 bg-white hover:bg-accent text-foreground text-xs font-bold rounded-lg border border-border shadow-2xs transition-colors disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
            >
              <i className="ri-hard-drive-2-line text-xs text-emerald-600" />
              <span>{testingDeviceTelegram ? $ui("Sending...") : $ui("Test Device Offline Alert")}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer bg-white p-2.5 rounded-xl border border-border">
              <input
                type="checkbox"
                checked={getVal("biometric_offline_alert_enabled") !== "false"}
                onChange={(e) => updateValue("biometric_offline_alert_enabled", String(e.target.checked))}
                className="w-4 h-4 rounded border-input text-primary accent-primary cursor-pointer"
              />
              <span>{$ui("Enable Terminal Offline Telegram Alerts")}</span>
            </label>

            <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-border">
              <span className="text-xs text-muted-foreground whitespace-nowrap">{$ui("Alert after inactive:")}</span>
              <select
                value={getVal("biometric_offline_threshold_minutes") || "60"}
                onChange={(e) => updateValue("biometric_offline_threshold_minutes", e.target.value)}
                className="flex-1 bg-transparent text-xs font-bold text-foreground focus:outline-none cursor-pointer"
              >
                <option value="30">{$ui("30 minutes")}</option>
                <option value="45">{$ui("45 minutes")}</option>
                <option value="60">{$ui("60 minutes (Standard)")}</option>
                <option value="90">{$ui("90 minutes")}</option>
                <option value="120">{$ui("120 minutes (2h)")}</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
