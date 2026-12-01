import { api } from "@/shared/lib/apiClient";
import { saveSystemSettings } from "@/shared/lib/systemSettingsClient";

export type ReminderType = "check_in" | "check_out";

export interface ReminderRecipient {
  id: string;
  first_name: string;
  last_name: string;
  telegram_username: string | null;
  linked: boolean;
}

export interface ReminderResult {
  employeeId: string;
  name: string;
  status: "sent" | "failed" | "not_linked" | "already_sent";
  error?: string;
}

export interface BotStatus {
  configured: boolean;
  source: "settings" | "env" | null;
  bot: { id: number; username: string | null; name: string | null } | null;
  error: string | null;
}

export interface BotExchangeResult {
  bot: { id: number; username: string | null; name: string | null };
  webhook: { registered: boolean; message: string | null };
}

export const REMINDERS_ENABLED_KEY = "telegram_attendance_reminders_enabled";

export const getReminderOverview = () =>
  api.get<{ enabled: boolean; recipients: ReminderRecipient[] }>("/attendance/telegram-reminders");

export const sendRemindersNow = (type: ReminderType, employeeId?: string) =>
  api.post<{ results: ReminderResult[] }>("/attendance/telegram-reminders/send", { type, ...(employeeId ? { employeeId } : {}) });

export const getBotStatus = () => api.get<BotStatus>("/settings/telegram/bot");

export const exchangeBotToken = (token: string) => api.put<BotExchangeResult>("/settings/telegram/bot", { token });

export async function saveRemindersEnabled(enabled: boolean) {
  const { error } = await saveSystemSettings([{ key: REMINDERS_ENABLED_KEY, value: String(enabled), type: "boolean" }]);
  if (error) throw new Error(error.message);
}
