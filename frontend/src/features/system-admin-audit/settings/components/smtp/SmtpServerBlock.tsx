import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { SmtpConfig } from "../../hooks/useSmtpSettings";
import { SmtpField, SmtpInput } from "./SmtpFormControls";

interface SmtpServerBlockProps {
  config: SmtpConfig;
  onUpdate: (key: keyof SmtpConfig, val: string) => void;
  applyPreset: (name: string) => void;
  quickFill: Record<string, Partial<SmtpConfig>>;
  hasPassword: boolean;
  showPass: boolean;
  setShowPass: React.Dispatch<React.SetStateAction<boolean>>;
}

export const SmtpServerBlock: React.FC<SmtpServerBlockProps> = ({
  config,
  onUpdate,
  applyPreset,
  quickFill,
  hasPassword,
  showPass,
  setShowPass,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-2xl border border-border p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">{$ui("Server Settings")}</h4>

        {/* Presets */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">{$ui("Presets:")}</span>
          {Object.keys(quickFill).map((preset) => (
            <button
              key={preset}
              type="button"
              id={`smtp-preset-${preset.toLowerCase()}`}
              onClick={() => applyPreset(preset)}
              className={`px-2.5 py-0.5 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
                config.smtp_host === quickFill[preset].smtp_host
                  ? "bg-primary dark:bg-blue-600 text-primary-foreground border-primary dark:border-blue-600"
                  : "bg-muted text-foreground border-border hover:border-gray-400"
              }`}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {/* Server + Port */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-4">
        <SmtpField label={$ui("SMTP Host")}>
          <SmtpInput
            id="smtp-host"
            value={config.smtp_host}
            onChange={(v) => onUpdate("smtp_host", v)}
            placeholder={$ui("smtp.gmail.com")}
          />
        </SmtpField>
        <SmtpField label={$ui("Port")}>
          <SmtpInput
            id="smtp-port"
            type="number"
            value={config.smtp_port}
            onChange={(v) => {
              onUpdate("smtp_port", v);
              if (v === "465") onUpdate("smtp_secure", "true");
              else if (v === "587" || v === "25") onUpdate("smtp_secure", "false");
            }}
            placeholder="587"
          />
        </SmtpField>
      </div>

      {/* Username + Password */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <SmtpField label={$ui("Username")}>
          <SmtpInput
            id="smtp-username"
            type="email"
            value={config.smtp_user}
            onChange={(v) => onUpdate("smtp_user", v)}
            placeholder={config.smtp_from_email || "your@email.com"}
          />
        </SmtpField>

        <SmtpField label={$ui("Password")}>
          <div className="relative">
            <SmtpInput
              id="smtp-password"
              type={showPass ? "text" : "password"}
              value={config.smtp_pass}
              onChange={(v) => onUpdate("smtp_pass", v)}
              placeholder={hasPassword ? "••••••••••••••••" : $ui("App password")}
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground dark:hover:text-slate-300 cursor-pointer"
            >
              <i className={showPass ? "ri-eye-off-line text-sm" : "ri-eye-line text-sm"} />
            </button>
          </div>
        </SmtpField>
      </div>

      {/* SSL/TLS Toggle */}
      <label className="flex items-center gap-2 cursor-pointer pt-1">
        <input
          type="checkbox"
          checked={config.smtp_secure === "true"}
          onChange={(e) => {
            const nextSecure = e.target.checked ? "true" : "false";
            onUpdate("smtp_secure", nextSecure);
            if (nextSecure === "true" && config.smtp_port === "587") {
              onUpdate("smtp_port", "465");
            } else if (nextSecure === "false" && config.smtp_port === "465") {
              onUpdate("smtp_port", "587");
            }
          }}
          className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary"
        />
        <span className="text-xs text-foreground font-medium">{$ui("SSL / TLS (Port 465)")}</span>
      </label>
    </div>
  );
};
