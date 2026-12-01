import type { NotificationsSettingsProps } from "@/features/notifications-announcements";
import { EventNotificationsMatrix, notificationKeys } from "@/features/notifications-announcements";
import { TelegramRoutingSettingsCard } from "@/features/notifications-announcements";
import { AnnouncementAlertSoundCard } from "@/features/notifications-announcements";
import { TelegramRemindersCard } from "@/features/notifications-announcements";
import { useAuth } from "@/features/auth";
import { AttendanceDistanceAlertsSettings } from "./AttendanceDistanceAlertsSettings";

export function NotificationsSettings({
  getVal,
  updateValue,
  hasChanges,
  saveAllNotifications,
  saving,
}: NotificationsSettingsProps) {
  const { user } = useAuth();
  const actorName = (user?.user_metadata?.display_name as string) || user?.email || "Unknown";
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

      <AttendanceDistanceAlertsSettings />

      {/* Section 2: Telegram Channels & Bot Routing */}
      <TelegramRoutingSettingsCard
        getVal={getVal}
        updateValue={updateValue}
        hasChanges={hasChanges}
        saveAllNotifications={saveAllNotifications}
        saving={saving}
        telegramKeys={telegramKeys}
      />

      <TelegramRemindersCard actorName={actorName} />

      {/* Section 3: Announcement Alert Severity & Sound Rules */}
      <AnnouncementAlertSoundCard
        getVal={getVal}
        updateValue={updateValue}
      />
    </div>
  );
}
