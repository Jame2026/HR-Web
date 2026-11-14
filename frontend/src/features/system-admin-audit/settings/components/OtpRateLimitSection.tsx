import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useAuth } from "@/features/auth";
import { useOtpRateLimit } from "../hooks/useOtpRateLimit";

function OtpField({
  id,
  label,
  value,
  unit,
  onChange,
  min = 1,
  max = 9999,
}: {
  id: string;
  label: string;
  value: string;
  unit?: string;
  onChange: (v: string) => void;
  min?: number;
  max?: number;
}) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-foreground">
        {$ui(label)}
      </label>
      <div className="relative">
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-3.5 py-2.5 pr-14 rounded-xl border border-border bg-white text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 dark:focus:ring-blue-500/20 focus:border-primary dark:focus:border-blue-500 transition-colors appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        {unit && (
          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground pointer-events-none select-none">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

export function OtpRateLimitSection() {
  const $ui = useAppUiText();
  const { user } = useAuth();
  const actorName =
    (user?.user_metadata?.display_name as string) || user?.email || "Unknown";

  const {
    config,
    update,
    loading,
    save,
    saving,
    dirty,
    lastSaved,
    toggleTelegramOtp,
    togglingTelegramOtp,
  } = useOtpRateLimit(actorName);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const isTelegramEnabled = config.telegram_otp_enabled !== "false";

  return (
    <div className="w-full space-y-5">
      {/* Header */}
      <div className="flex items-center gap-2.5 pb-3 border-b border-border">
        <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
          <i className="ri-shield-keyhole-line text-lg" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-foreground">{$ui("OTP Rate Limits")}</h3>
        </div>
      </div>

      {/* Telegram Phone OTP Delivery Channel Card */}
      <div className="bg-white rounded-2xl border border-border p-5 shadow-xs flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-[#229ED9] flex items-center justify-center text-xl shrink-0">
            <i className="ri-telegram-fill" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-bold text-foreground">{$ui("Phone OTP via Telegram Bot")}</h4>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1.5 ${
                  isTelegramEnabled
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60"
                    : "bg-muted text-foreground dark:bg-slate-800 dark:text-muted-foreground"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isTelegramEnabled ? "bg-emerald-500" : "bg-gray-400"
                  }`}
                />
                {isTelegramEnabled ? $ui("Active") : $ui("Disabled")}
              </span>
            </div>
          </div>
        </div>

        {/* Switch Toggle */}
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-semibold text-foreground">
            {togglingTelegramOtp ? $ui("Saving...") : isTelegramEnabled ? $ui("Enabled") : $ui("Disabled")}
          </span>
          <button
            type="button"
            role="switch"
            disabled={togglingTelegramOtp}
            aria-checked={isTelegramEnabled}
            onClick={() => toggleTelegramOtp(!isTelegramEnabled)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-50 ${
              isTelegramEnabled ? "bg-emerald-600" : "bg-gray-300 dark:bg-slate-700"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                isTelegramEnabled ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Main Limits Card */}
      <div className="bg-white rounded-2xl border border-border p-5 sm:p-6 space-y-5 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <OtpField
            id="otp-lifetime"
            label={$ui("Code Lifetime")}
            value={config.otp_code_lifetime_minutes}
            unit="min"
            onChange={(v) => update("otp_code_lifetime_minutes", v)}
            min={1}
            max={60}
          />
          <OtpField
            id="otp-per-hour"
            label={$ui("Max Codes Per Hour")}
            value={config.otp_codes_per_hour}
            unit="codes"
            onChange={(v) => update("otp_codes_per_hour", v)}
            min={1}
            max={20}
          />
          <OtpField
            id="otp-wrong-tries"
            label={$ui("Wrong Tries Limit")}
            value={config.otp_wrong_tries_per_code}
            unit="tries"
            onChange={(v) => update("otp_wrong_tries_per_code", v)}
            min={1}
            max={10}
          />
          <OtpField
            id="otp-resend-wait"
            label={$ui("Cooldown Before Resending")}
            value={config.otp_resend_wait_seconds}
            unit="sec"
            onChange={(v) => update("otp_resend_wait_seconds", v)}
            min={10}
            max={3600}
          />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-border">
          <p className="text-[11px] text-muted-foreground">
            {lastSaved
              ? $ui("Last updated: {{value0}}", { value0: (new Date(lastSaved).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })) })
              : $ui("Default settings active")}
          </p>

          <div className="flex items-center gap-3">
            {dirty && (
              <span className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1">
                <i className="ri-error-warning-line text-xs" />{$ui("Unsaved")}</span>
            )}
            <button
              id="otp-save-btn"
              type="button"
              disabled={saving || !dirty}
              onClick={save}
              className="flex items-center gap-1.5 px-4 py-2 bg-primary dark:bg-blue-600 hover:bg-[#1F336A] dark:hover:bg-blue-700 disabled:opacity-50 text-primary-foreground rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
            >
              {saving ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{$ui("Saving...")}</span>
                </>
              ) : (
                <>
                  <i className="ri-save-line text-xs" />
                  <span>{$ui("Save")}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
