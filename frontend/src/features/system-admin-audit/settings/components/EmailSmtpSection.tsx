import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth";
import { useSmtpSettings } from "../hooks/useSmtpSettings";
import { SmtpFeatureToggles } from "./smtp/SmtpFeatureToggles";
import { SmtpSenderBlock } from "./smtp/SmtpSenderBlock";
import { SmtpServerBlock } from "./smtp/SmtpServerBlock";
import { SmtpActionToolbar } from "./smtp/SmtpActionToolbar";

export function EmailSmtpSection() {
  const $ui = useAppUiText();
  const { user } = useAuth();
  const actorName =
    (user?.user_metadata?.display_name as string) || user?.email || "Unknown";

  const {
    config,
    update,
    applyPreset,
    load,
    loading,
    save,
    saving,
    sendTest,
    testing,
    hasPassword,
    dirty,
    QUICK_FILL,
  } = useSmtpSettings(actorName);

  const [showPass, setShowPass] = useState(false);
  const [testRecipient, setTestRecipient] = useState(user?.email || "");

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const isConfigured = Boolean(config.smtp_host && config.smtp_from_email && hasPassword);

  return (
    <div className="w-full space-y-5">
      {/* ── Status Header ── */}
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-400 flex items-center justify-center font-bold shrink-0">
            <i className="ri-mail-settings-line text-lg" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-foreground">{$ui("Email Delivery (SMTP)")}</h3>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1.5 ${
                  isConfigured
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60"
                    : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isConfigured ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                />
                {isConfigured ? $ui("Configured") : $ui("Not Configured")}
              </span>
            </div>
          </div>
        </div>
      </div>

      <SmtpFeatureToggles
        sendOnSignup={config.smtp_send_on_signup}
        sendOnInvite={config.smtp_send_on_invite}
        onUpdate={update}
      />

      <SmtpSenderBlock
        fromEmail={config.smtp_from_email}
        fromName={config.smtp_from_name}
        onUpdate={update}
      />

      <SmtpServerBlock
        config={config}
        onUpdate={update}
        applyPreset={applyPreset}
        quickFill={QUICK_FILL}
        hasPassword={hasPassword}
        showPass={showPass}
        setShowPass={setShowPass}
      />

      <SmtpActionToolbar
        saving={saving}
        dirty={dirty}
        save={save}
        isConfigured={isConfigured}
        testRecipient={testRecipient}
        setTestRecipient={setTestRecipient}
        testing={testing}
        sendTest={sendTest}
      />
    </div>
  );
}
