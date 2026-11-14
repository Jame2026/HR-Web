import { useUiText as useAppUiText } from "@/hooks/useUiText";
import "./historyEntry.css";
import { memo, useId } from "react";
import type { PersonalSectionProps } from "./types";

export const PersonalContactSection = memo(function PersonalContactSection({
  form,
  onChange,
}: PersonalSectionProps) {
  const $ui = useAppUiText();
  const contactId = useId();
  return (
    <div className="employee-history-entry pt-4 border-t border-border w-full space-y-3">
      <div className="flex items-center gap-2">
        <span className="w-6 h-6 rounded-none bg-primary text-primary-foreground flex items-center justify-center text-xs ">
          <i className="ri-contacts-book-2-line text-xs" />
        </span>
        <h3 className="text-xs font-black text-primary uppercase tracking-wider">{$ui("Contact Info")}</h3>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-x-4 gap-y-3">
        {/* Phone Number */}
        <div>
          <label htmlFor={`${contactId}-phone`} className="block text-xs font-extrabold text-foreground mb-1">{$ui("Phone Number")}<span className="text-rose-500">*</span>
          </label>
          <div className="employee-contact-phone flex min-w-0 items-center border border-input bg-white focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
            <div aria-hidden="true" className="flex shrink-0 items-center gap-1 border-r border-border px-2 text-muted-foreground pointer-events-none select-none text-xs">
              <span className="text-base leading-none">🇰🇭</span>
              <i className="ri-arrow-down-s-line text-[10px] text-muted-foreground" />
            </div>
            <input
              id={`${contactId}-phone`}
              type="tel"
              required
              value={form.phone || ""}
              onChange={(e) => onChange("phone", e.target.value)}
              placeholder="091 234 567"
              className="min-w-0 flex-1 rounded-none border-0 bg-white text-xs font-bold text-foreground focus:outline-none"
            />
          </div>
        </div>

        {/* Home Phone Number */}
        <div>
          <label htmlFor={`${contactId}-home`} className="block text-xs font-extrabold text-foreground mb-1">{$ui("Home Phone Number")}</label>
          <div className="employee-contact-phone flex min-w-0 items-center border border-input bg-white focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
            <div aria-hidden="true" className="flex shrink-0 items-center gap-1 border-r border-border px-2 text-muted-foreground pointer-events-none select-none text-xs">
              <span className="text-base leading-none">🇰🇭</span>
              <i className="ri-arrow-down-s-line text-[10px] text-muted-foreground" />
            </div>
            <input
              id={`${contactId}-home`}
              type="tel"
              value={form.home_phone || ""}
              onChange={(e) => onChange("home_phone", e.target.value)}
              placeholder="091 234 567"
              className="min-w-0 flex-1 rounded-none border-0 bg-white text-xs font-bold text-foreground focus:outline-none"
            />
          </div>
        </div>

        {/* Office Phone Number */}
        <div>
          <label htmlFor={`${contactId}-office`} className="block text-xs font-extrabold text-foreground mb-1">{$ui("Office Phone Number")}</label>
          <div className="employee-contact-phone flex min-w-0 items-center border border-input bg-white focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
            <div aria-hidden="true" className="flex shrink-0 items-center gap-1 border-r border-border px-2 text-muted-foreground pointer-events-none select-none text-xs">
              <span className="text-base leading-none">🇰🇭</span>
              <i className="ri-arrow-down-s-line text-[10px] text-muted-foreground" />
            </div>
            <input
              id={`${contactId}-office`}
              type="tel"
              value={form.office_phone || ""}
              onChange={(e) => onChange("office_phone", e.target.value)}
              placeholder="091 234 567"
              className="min-w-0 flex-1 rounded-none border-0 bg-white text-xs font-bold text-foreground focus:outline-none"
            />
          </div>
        </div>

        {/* Email */}
        <div>
          <label htmlFor={`${contactId}-email`} className="block text-xs font-extrabold text-foreground mb-1">{$ui("Email")}</label>
          <input
            id={`${contactId}-email`}
            type="email"
            value={form.email || ""}
            onChange={(e) => onChange("email", e.target.value)}
            placeholder={$ui("e.g. employee@company.com")}
            className="w-full px-3.5 py-2.5 rounded-none bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all "
          />
        </div>

        <div>
          <label htmlFor={`${contactId}-username`} className="block text-xs font-extrabold text-foreground mb-1">{$ui("Telegram Username")}</label>
          <input id={`${contactId}-username`} type="text" value={form.telegram_username || ""} onChange={(e) => onChange("telegram_username", e.target.value.replace(/^@+/, ""))} placeholder={$ui("@username")} className="w-full px-3.5 py-2.5 rounded-none bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
        </div>

        <div>
          <label htmlFor={`${contactId}-chat`} className="block text-xs font-extrabold text-foreground mb-1">{$ui("Telegram ID / Chat ID")}</label>
          <input id={`${contactId}-chat`} type="text" value={form.telegram_chat_id || ""} onChange={(e) => onChange("telegram_chat_id", e.target.value.trim())} placeholder={$ui("Optional; bot can link it after /start")} className="w-full px-3.5 py-2.5 rounded-none bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
          <p className="mt-1 text-[10px] text-muted-foreground">{$ui("The employee must start the HRM_OPS bot before Telegram can deliver reminders.")}</p>
        </div>
      </div>
    </div>
  );
});
