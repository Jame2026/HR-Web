import { api } from "@/shared/lib/apiClient";

// Thin wrapper around the Express Telegram endpoint. Kept
// generic (raw HTML message string, optional inline "open in app" button)
// so any module — attendance, leave, meeting rooms, announcements,
// onboarding, offboarding, etc. — can post to the shared HR Telegram group
// without needing its own endpoint. Callers are responsible for
// checking system_settings.telegram_notify_enabled (and any event-specific
// scope) before calling this — or just use notifyTelegramEvent() below,
// which does that check for you.
export async function sendTelegramMessage(
  message: string,
  button?: { text: string; url: string },
  chatId?: string
): Promise<void> {
  await api.post("/notifications/telegram/send", {
    message,
    ...(button ? { buttonText: button.text, buttonUrl: button.url } : {}),
    ...(chatId ? { chat_id: chatId } : {}),
  });
}

export async function isTelegramNotifyEnabled(): Promise<boolean> {
  const { enabled } = await api.get<{ enabled: boolean }>("/notifications/telegram/enabled");
  return enabled;
}

// One-call helper for the common case: check the global toggle, send, and
// swallow any failure (a Telegram outage should never surface as an error
// in an HR workflow that already succeeded). Call it without awaiting —
// same fire-and-forget pattern as the in-app `notify()` calls it sits next
// to at each call site.
export async function notifyTelegramEvent(
  message: string,
  button?: { text: string; url: string },
  chatId?: string
): Promise<void> {
  try {
    if (!(await isTelegramNotifyEnabled())) return;
    await sendTelegramMessage(message, button, chatId);
  } catch (err) {
    console.warn("Telegram notify failed:", err);
  }
}

export function escapeTelegramHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Builds an absolute link into the app from a path (e.g. "/leave"), for use
// as a Telegram inline button target.
export function hrNexusUrl(path: string): string {
  const rawUrl = (import.meta.env.VITE_APP_URL || "").trim();
  const isLocalOrInsecure =
    !rawUrl || rawUrl.includes("localhost") || rawUrl.includes("127.0.0.1") || !rawUrl.startsWith("https://");
  const appUrl = (isLocalOrInsecure ? "https://hrsystem.opssolution.tech" : rawUrl).replace(/\/$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${appUrl}${cleanPath}`;
}
