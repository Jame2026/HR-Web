import { useCallback, useEffect, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { EmployeeSearchSelect } from "@/features/employees-hr";
import {
  exchangeBotToken,
  getBotStatus,
  getReminderOverview,
  saveRemindersEnabled,
  sendRemindersNow,
  type BotStatus,
  type ReminderRecipient,
  type ReminderResult,
  type ReminderType,
} from "../telegramRemindersApi";

const errorText = (error: unknown, fallback: string) => (error instanceof Error && error.message) || fallback;

function summarize(results: ReminderResult[]) {
  const count = (status: ReminderResult["status"]) => results.filter((r) => r.status === status).length;
  return { sent: count("sent"), failed: count("failed"), notLinked: count("not_linked"), alreadySent: count("already_sent") };
}

/**
 * Attendance reminder controls on the Notifications settings page: the on/off switch for the
 * automatic check-in/check-out reminders, a manual "send now", and the Telegram bot token.
 */
export function TelegramRemindersCard({ actorName }: Readonly<{ actorName: string }>) {
  const $ui = useUiText();
  const [enabled, setEnabled] = useState(false);
  const [recipients, setRecipients] = useState<ReminderRecipient[]>([]);
  const [bot, setBot] = useState<BotStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [toggling, setToggling] = useState(false);

  const [type, setType] = useState<ReminderType>("check_in");
  const [employeeId, setEmployeeId] = useState("");
  const [sending, setSending] = useState(false);
  const [lastResults, setLastResults] = useState<ReminderResult[] | null>(null);

  const [newToken, setNewToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [exchanging, setExchanging] = useState(false);
  const [webhookNote, setWebhookNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [overview, status] = await Promise.all([getReminderOverview(), getBotStatus()]);
      setEnabled(overview.enabled);
      setRecipients(overview.recipients);
      setBot(status);
    } catch (error) {
      setLoadError(errorText(error, $ui("Could not load Telegram reminder settings.")));
    } finally {
      setLoading(false);
    }
  }, [$ui]);

  useEffect(() => { void load(); }, [load]);

  const toggle = async () => {
    const next = !enabled;
    setToggling(true);
    try {
      await saveRemindersEnabled(next);
      setEnabled(next);
      toast($ui(next ? "Reminders Enabled" : "Reminders Disabled"), $ui(next
        ? "Employees will get automatic Telegram reminders for missing check-ins and check-outs."
        : "Automatic Telegram attendance reminders are off. You can still send one manually."), "success");
      logActivity({ module: "settings", action: "updated", entityType: "system_setting", entityId: null, actorName, actorRole: "admin",
        description: `Telegram attendance reminders ${next ? "enabled" : "disabled"}` });
    } catch (error) {
      toast($ui("Error"), errorText(error, $ui("Failed to update the reminder setting.")), "error");
    } finally {
      setToggling(false);
    }
  };

  const send = async () => {
    setSending(true);
    setLastResults(null);
    try {
      const { results } = await sendRemindersNow(type, employeeId || undefined);
      setLastResults(results);
      const { sent, failed } = summarize(results);
      if (!results.length) {
        toast($ui("Nothing to Send"), $ui(employeeId
          ? "This employee has no missing punch to remind about right now."
          : "No employee is currently missing this punch."), "info");
      } else {
        toast($ui("Reminders Sent"), $ui("{{sent}} sent, {{failed}} failed.", { sent, failed }), failed ? "error" : "success");
      }
      if (sent) {
        logActivity({ module: "settings", action: "created", entityType: "telegram_reminder", entityId: employeeId || null, actorName, actorRole: "admin",
          description: `Manual Telegram ${type === "check_in" ? "check-in" : "check-out"} reminder sent to ${sent} employee(s)` });
      }
    } catch (error) {
      toast($ui("Error"), errorText(error, $ui("Failed to send reminders.")), "error");
    } finally {
      setSending(false);
    }
  };

  const exchange = async () => {
    setExchanging(true);
    setWebhookNote(null);
    try {
      const result = await exchangeBotToken(newToken);
      setNewToken("");
      setShowToken(false);
      setWebhookNote(result.webhook.registered ? null : result.webhook.message);
      toast($ui("Bot Token Updated"), $ui("Now sending as @{{name}}.", { name: result.bot.username || result.bot.name || "bot" }), "success");
      logActivity({ module: "settings", action: "updated", entityType: "system_setting", entityId: null, actorName, actorRole: "admin",
        description: `Telegram bot token changed to @${result.bot.username || result.bot.id}` });
      setBot(await getBotStatus());
    } catch (error) {
      toast($ui("Error"), errorText(error, $ui("Telegram rejected this bot token.")), "error");
    } finally {
      setExchanging(false);
    }
  };

  const pickable = recipients.map((r) => ({ id: r.id, first_name: r.first_name, last_name: r.last_name, role: r.linked ? undefined : $ui("Not linked to Telegram") }));
  const counts = lastResults ? summarize(lastResults) : null;

  return (
    <section aria-labelledby="telegram-reminders-title" className="space-y-5 rounded-2xl border border-border bg-white p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-lg text-[#229ED9] dark:bg-sky-950/60">
            <i className="ri-alarm-line" aria-hidden="true" />
          </span>
          <div>
            <h3 id="telegram-reminders-title" className="text-sm font-bold text-foreground">{$ui("Telegram Attendance Reminders")}</h3>
            <p className="text-xs text-muted-foreground">{$ui("Reminds employees by Telegram when a check-in or check-out is missing.")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label={$ui("Automatic attendance reminders")}
            disabled={loading || toggling}
            onClick={toggle}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 ${enabled ? "bg-primary" : "bg-gray-300 dark:bg-slate-700"}`}
          >
            <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ${enabled ? "translate-x-5" : "translate-x-0"}`} />
          </button>
          <span className={`select-none text-xs font-medium ${enabled ? "text-foreground" : "text-muted-foreground"}`}>
            {toggling ? $ui("Saving...") : $ui(enabled ? "Enabled" : "Disabled")}
          </span>
        </div>
      </div>

      {loadError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50 p-3 text-xs text-red-600">
          <span>{loadError}</span>
          <button type="button" onClick={() => void load()} className="cursor-pointer font-semibold hover:underline">{$ui("Retry")}</button>
        </div>
      )}

      {/* Manual send */}
      <div className="space-y-3 rounded-xl border border-border bg-muted p-4">
        <div>
          <p className="text-xs font-bold text-foreground">{$ui("Send a Reminder Now")}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{$ui("Leave the employee empty to remind everyone whose punch is overdue. Works even when automatic reminders are off.")}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-[auto_1fr_auto] sm:items-end">
          <div className="flex gap-1 rounded-lg border border-border bg-white p-1" role="radiogroup" aria-label={$ui("Reminder type")}>
            {(["check_in", "check_out"] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={type === value}
                onClick={() => setType(value)}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${type === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {$ui(value === "check_in" ? "Check-in" : "Check-out")}
              </button>
            ))}
          </div>
          <div>
            <label htmlFor="reminder-employee" className="mb-1 block text-[11px] font-semibold text-muted-foreground">{$ui("Employee (optional)")}</label>
            <EmployeeSearchSelect id="reminder-employee" employees={pickable} value={employeeId} onChange={setEmployeeId} placeholder={$ui("All employees with an overdue punch")} />
          </div>
          <button
            type="button"
            onClick={send}
            disabled={sending || loading || !bot?.configured}
            className="flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#229ED9] px-4 text-xs font-bold text-white transition-colors hover:bg-[#1C8EC4] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <i className={sending ? "ri-loader-4-line animate-spin" : "ri-send-plane-line"} aria-hidden="true" />
            <span>{sending ? $ui("Sending...") : $ui("Send Reminder")}</span>
          </button>
        </div>
        {!bot?.configured && !loading && <p className="text-[11px] text-amber-700">{$ui("Set a bot token below before sending reminders.")}</p>}
        {counts && lastResults && lastResults.length > 0 && (
          <div aria-live="polite" className="space-y-1.5 rounded-lg border border-border bg-white p-3 text-xs">
            <p className="font-semibold text-foreground">
              {$ui("{{sent}} sent, {{failed}} failed, {{notLinked}} not linked, {{alreadySent}} already sent", counts)}
            </p>
            <ul className="max-h-32 space-y-0.5 overflow-y-auto text-muted-foreground">
              {lastResults.filter((r) => r.status !== "sent").map((r) => (
                <li key={r.employeeId}>
                  {r.name}: {r.status === "failed" ? `${$ui("Failed")} (${r.error || ""})` : $ui(r.status === "not_linked" ? "Not linked to Telegram" : "Already sent this minute")}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Bot token exchange */}
      <div className="space-y-3 rounded-xl border border-border bg-muted p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-foreground">{$ui("Telegram Bot")}</p>
          {bot && (
            <span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${bot.bot
              ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
              : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-300"}`}>
              {bot.bot ? $ui("Connected") : $ui(bot.configured ? "Token not working" : "Not configured")}
            </span>
          )}
        </div>
        {bot?.bot && (
          <p className="text-xs text-muted-foreground">
            {$ui("Sending as")} <strong className="text-foreground">@{bot.bot.username || bot.bot.name}</strong>
            {" · "}{$ui(bot.source === "settings" ? "Token saved in Settings" : "Token from server .env")}
          </p>
        )}
        {bot?.error && <p className="text-xs text-red-600">{bot.error}</p>}
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => { e.preventDefault(); if (newToken.trim()) void exchange(); }}
        >
          <div className="relative flex-1">
            <label htmlFor="telegram-new-token" className="sr-only">{$ui("New bot token")}</label>
            <input
              id="telegram-new-token"
              type={showToken ? "text" : "password"}
              autoComplete="off"
              spellCheck={false}
              value={newToken}
              onChange={(e) => setNewToken(e.target.value)}
              placeholder={$ui("Paste a new bot token from @BotFather")}
              className="w-full rounded-lg border border-border bg-white py-2 pl-3 pr-10 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowToken((v) => !v)}
              aria-label={$ui(showToken ? "Hide token" : "Show token")}
              className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
            >
              <i className={showToken ? "ri-eye-off-line" : "ri-eye-line"} aria-hidden="true" />
            </button>
          </div>
          <button
            type="submit"
            disabled={exchanging || !newToken.trim()}
            className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-4 text-xs font-bold text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            <i className={exchanging ? "ri-loader-4-line animate-spin" : "ri-exchange-line"} aria-hidden="true" />
            <span>{exchanging ? $ui("Verifying...") : $ui("Verify & Replace Token")}</span>
          </button>
        </form>
        <p className="text-[11px] text-muted-foreground">{$ui("The token is checked with Telegram before it is saved, and it is never shown again. It takes effect immediately for reminders, OTP codes and alerts.")}</p>
        {webhookNote && <p className="text-[11px] text-amber-700">{webhookNote}</p>}
      </div>
    </section>
  );
}
