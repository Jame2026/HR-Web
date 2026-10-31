import { useState, useCallback } from "react";
import { settingsAuthHeader } from "@/features/system-admin/settings/services/authHeader";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { getSystemSettings, saveSystemSettings } from "@/features/system-admin/settings/services/systemSettingsApi";

export interface SmtpConfig {
  smtp_host: string;
  smtp_port: string;
  smtp_secure: string;          // "true" | "false"
  smtp_user: string;
  smtp_pass: string;            // never returned — write-only display
  smtp_from_name: string;
  smtp_from_email: string;
  smtp_send_on_signup: string;  // "true" | "false"
  smtp_send_on_invite: string;  // "true" | "false"
}

const SMTP_KEYS: (keyof SmtpConfig)[] = [
  "smtp_host",
  "smtp_port",
  "smtp_secure",
  "smtp_user",
  "smtp_pass",
  "smtp_from_name",
  "smtp_from_email",
  "smtp_send_on_signup",
  "smtp_send_on_invite",
];

const QUICK_FILL: Record<string, Partial<SmtpConfig>> = {
  Gmail: {
    smtp_host: "smtp.gmail.com",
    smtp_port: "465",
    smtp_secure: "true",
  },
  Brevo: {
    smtp_host: "smtp-relay.brevo.com",
    smtp_port: "587",
    smtp_secure: "false",
  },
  Outlook: {
    smtp_host: "smtp.office365.com",
    smtp_port: "587",
    smtp_secure: "false",
  },
};

export function useSmtpSettings(actorName: string) {
  const [config, setConfig] = useState<SmtpConfig>({
    smtp_host: "",
    smtp_port: "587",
    smtp_secure: "false",
    smtp_user: "",
    smtp_pass: "",
    smtp_from_name: "",
    smtp_from_email: "",
    smtp_send_on_signup: "false",
    smtp_send_on_invite: "true",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [hasPassword, setHasPassword] = useState(false);
  const [dirty, setDirty] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await getSystemSettings(SMTP_KEYS);

    const map: Partial<SmtpConfig> = {};
    let pwdSaved = false;
    (data || []).forEach(({ key, value, is_set }: { key: string; value: string | null; is_set?: boolean }) => {
      if (key === "smtp_pass") {
        // The server never returns the password, only whether one is saved.
        pwdSaved = Boolean(is_set || value);
      } else {
        (map as any)[key] = value ?? "";
      }
    });
    setConfig((prev) => ({ ...prev, ...map, smtp_pass: "" }));
    setHasPassword(pwdSaved);
    setDirty(false);
    setLoading(false);
  }, []);

  const update = useCallback(<K extends keyof SmtpConfig>(key: K, value: SmtpConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  }, []);

  const applyPreset = useCallback((preset: string) => {
    const vals = QUICK_FILL[preset];
    if (!vals) return;
    setConfig((prev) => ({ ...prev, ...vals }));
    setDirty(true);
  }, []);

  const save = useCallback(async () => {
    setSaving(true);
    try {
      const upserts = SMTP_KEYS
        .filter((k) => {
          if (k === "smtp_pass") return Boolean(config.smtp_pass); // only write if user typed something
          return true;
        })
        .map((k) => ({ key: k, value: config[k] }));

      const { error } = await saveSystemSettings(upserts);

      if (error) throw error;

      if (config.smtp_pass) setHasPassword(true);
      setDirty(false);
      toast("Saved", "SMTP email settings updated.", "success");
      logActivity({
        module: "settings",
        action: "updated",
        entityType: "system_setting",
        entityId: null,
        actorName,
        actorRole: "admin",
        description: "SMTP email configuration updated",
      });
    } catch (err: any) {
      toast("Error", err?.message || "Failed to save SMTP settings.", "error");
    } finally {
      setSaving(false);
    }
  }, [config, actorName]);

  const sendTest = useCallback(async (customRecipient?: string) => {
    setTesting(true);
    try {
      // No recipient means the server sends to the signed-in user's email.
      const targetEmail = (customRecipient || "").trim();
      const res = await fetch("/api/settings/smtp/test", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await settingsAuthHeader()) },
        body: JSON.stringify(targetEmail ? { to: targetEmail } : {}),
      });
      const json = await res.json().catch(() => ({ message: "No response body from server" }));
      if (!res.ok) throw new Error(json?.message || json?.error?.message || "Test failed");
      toast("Test sent", json?.message || "Test email sent. Please check inbox & spam folder.", "success");
    } catch (err: any) {
      toast("Test failed", err?.message || "Could not send test email.", "error");
    } finally {
      setTesting(false);
    }
  }, []);

  return {
    config, update, applyPreset,
    load, loading,
    save, saving,
    sendTest, testing,
    hasPassword,
    dirty,
    QUICK_FILL,
  };
}
