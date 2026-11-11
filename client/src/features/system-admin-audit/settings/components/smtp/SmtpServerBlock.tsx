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
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-slate-800">
        <h4 className="text-xs font-bold text-gray-800 dark:text-slate-200 uppercase tracking-wider">
          Server Settings
        </h4>

        {/* Presets */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-gray-400">Presets:</span>
          {Object.keys(quickFill).map((preset) => (
            <button
              key={preset}
              type="button"
              id={`smtp-preset-${preset.toLowerCase()}`}
              onClick={() => applyPreset(preset)}
              className={`px-2.5 py-0.5 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
                config.smtp_host === quickFill[preset].smtp_host
                  ? "bg-[#253C7D] dark:bg-blue-600 text-white border-[#253C7D] dark:border-blue-600"
                  : "bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:border-gray-400"
              }`}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {/* Server + Port */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-4">
        <SmtpField label="SMTP Host">
          <SmtpInput
            id="smtp-host"
            value={config.smtp_host}
            onChange={(v) => onUpdate("smtp_host", v)}
            placeholder="smtp.gmail.com"
          />
        </SmtpField>
        <SmtpField label="Port">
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
        <SmtpField label="Username">
          <SmtpInput
            id="smtp-username"
            type="email"
            value={config.smtp_user}
            onChange={(v) => onUpdate("smtp_user", v)}
            placeholder={config.smtp_from_email || "your@email.com"}
          />
        </SmtpField>

        <SmtpField label="Password">
          <div className="relative">
            <SmtpInput
              id="smtp-password"
              type={showPass ? "text" : "password"}
              value={config.smtp_pass}
              onChange={(v) => onUpdate("smtp_pass", v)}
              placeholder={hasPassword ? "••••••••••••••••" : "App password"}
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-slate-300 cursor-pointer"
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
          className="w-3.5 h-3.5 rounded border-gray-300 text-[#253C7D] focus:ring-[#253C7D]"
        />
        <span className="text-xs text-gray-700 dark:text-slate-300 font-medium">
          SSL / TLS (Port 465)
        </span>
      </label>
    </div>
  );
};
