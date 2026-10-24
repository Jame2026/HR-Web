import React from "react";
import type { SmtpConfig } from "../../hooks/useSmtpSettings";
import { SmtpField, SmtpInput } from "./SmtpFormControls";

interface SmtpSenderBlockProps {
  fromEmail: string;
  fromName: string;
  onUpdate: (key: keyof SmtpConfig, val: string) => void;
}

export const SmtpSenderBlock: React.FC<SmtpSenderBlockProps> = ({
  fromEmail,
  fromName,
  onUpdate,
}) => {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <SmtpField label="Sender Email">
          <SmtpInput
            id="smtp-from-email"
            type="email"
            value={fromEmail}
            onChange={(v) => onUpdate("smtp_from_email", v)}
            placeholder="noreply@yourcompany.com"
          />
        </SmtpField>
        <SmtpField label="Sender Name">
          <SmtpInput
            id="smtp-from-name"
            value={fromName}
            onChange={(v) => onUpdate("smtp_from_name", v)}
            placeholder="HRM System"
          />
        </SmtpField>
      </div>
    </div>
  );
};
