import { useUiText as useAppUiText } from "@/hooks/useUiText";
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
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-2xl border border-border p-5 shadow-xs space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <SmtpField label={$ui("Sender Email")}>
          <SmtpInput
            id="smtp-from-email"
            type="email"
            value={fromEmail}
            onChange={(v) => onUpdate("smtp_from_email", v)}
            placeholder="noreply@yourcompany.com"
          />
        </SmtpField>
        <SmtpField label={$ui("Sender Name")}>
          <SmtpInput
            id="smtp-from-name"
            value={fromName}
            onChange={(v) => onUpdate("smtp_from_name", v)}
            placeholder={$ui("HRM System")}
          />
        </SmtpField>
      </div>
    </div>
  );
};
