import { api } from "@/shared/lib/apiClient";
import { notifyTelegramEvent, escapeTelegramHtml } from "./telegramNotify";

export type NotificationType = "info" | "warning" | "success" | "error";
export type NotificationSource =
  | "hire"
  | "leave"
  | "payroll"
  | "branches"
  | "system"
  | "employees"
  | "onboarding"
  | "offboard"
  | "finance"
  | "it_management"
  | "benefits"
  | "training"
  | "tools"
  | "announcements"
  | "meeting_rooms"
  | "meeting-rooms"
  | "password_reset"
  | "attendance"
  | "tasks";

export interface NotifyInput {
  title: string;
  message: string;
  type?: NotificationType | string;
  source?: NotificationSource | string;
  entityId?: string | null;
  recipientUserId?: string | null;
  branchId?: string | null;
  branch_id?: string | null;
  skipTelegram?: boolean;
}

const VALID_TYPES: string[] = ["info", "warning", "success", "error"];

// Notifications:
// Scoped to specific partner branch or company-wide (branch_id: null for Super Admin broadcast).
// Inserts into notifications table, with automatic fallback to "system"
// if a database check constraint has not yet been migrated for new sources.
export async function notify(entry: NotifyInput): Promise<boolean> {
  try {
    const resolvedType = entry.type && VALID_TYPES.includes(entry.type) ? entry.type : "info";
    let resolvedEntityId: string | null = null;
    if (entry.entityId) {
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entry.entityId)) resolvedEntityId = entry.entityId;
      else resolvedEntityId = entry.entityId.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0] || null;
    }
    await api.post("/notifications", {
      title: entry.title, message: entry.message, type: resolvedType,
      source: entry.source || "employees", entity_id: resolvedEntityId,
      recipient_user_id: entry.recipientUserId ?? null,
      branch_id: entry.branchId ?? entry.branch_id ?? null,
    });
    if (!entry.skipTelegram && !entry.recipientUserId) {
      const icon = entry.type === "error" ? "🚨" : entry.type === "warning" ? "⚠️" : entry.type === "success" ? "✅" : "📢";
      notifyTelegramEvent(`${icon} <b>${escapeTelegramHtml(entry.title)}</b>\n\n${escapeTelegramHtml(entry.message)}`).catch(() => {});
    }
    return true;
  } catch (err) {
    console.error("Unexpected error in notify():", err);
    return false;
  }
}