import { notificationKeys } from "../constants";
import type { NotificationsSettingsProps } from "./notifications/notificationsTypes";
import { EventNotificationsMatrix } from "./notifications/EventNotificationsMatrix";
import { TelegramRoutingSettingsCard } from "./notifications/TelegramRoutingSettingsCard";
import { AnnouncementAlertSoundCard } from "./notifications/AnnouncementAlertSoundCard";

export function NotificationsSettings({
  getVal,
  updateValue,
  hasChanges,
  saveAllNotifications,
  saving,
}: NotificationsSettingsProps) {
  const notifKeys = [
    ...notificationKeys.map((n) => n.key),
    "telegram_notify_enabled",
    "telegram_otp_enabled",
    "telegram_notifications_chat_id",
    "telegram_otp_chat_id",
    "biometric_offline_alert_enabled",
    "biometric_offline_threshold_minutes",
  ];

  const telegramKeys = [
    "telegram_notify_enabled",
    "telegram_otp_enabled",
    "telegram_notifications_chat_id",
    "telegram_otp_chat_id",
    "biometric_offline_alert_enabled",
    "biometric_offline_threshold_minutes",
  ];

  return (
    <div className="w-full space-y-8">
      {/* Section 1: Event Notification Matrix */}
      <EventNotificationsMatrix
        getVal={getVal}
        updateValue={updateValue}
        hasChanges={hasChanges}
        saveAllNotifications={saveAllNotifications}
        saving={saving}
        notifKeys={notifKeys}
      />

      {/* Section 2: Telegram Channels & Bot Routing */}
      <TelegramRoutingSettingsCard
        getVal={getVal}
        updateValue={updateValue}
        hasChanges={hasChanges}
        saveAllNotifications={saveAllNotifications}
        saving={saving}
        telegramKeys={telegramKeys}
      />

      {/* Section 3: Announcement Alert Severity & Sound Rules */}
      <AnnouncementAlertSoundCard
        getVal={getVal}
        updateValue={updateValue}
      />
    </div>
  );
}
