import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BasicInfoSectionProps } from "./types";
import { isPhoneSyntheticEmail } from "@/lib/phoneUtils";
import { ProfileEmergencyContactFields } from "./ProfileEmergencyContactFields";

export const ProfileContactAddressSection = memo(function ProfileContactAddressSection({
  employee,
  form,
  setForm,
  editing,
}: BasicInfoSectionProps) {
  const $ui = useAppUiText();
  const fullAddress =
    [
      employee.permanent_address,
      employee.permanent_city,
      employee.permanent_province && employee.permanent_province !== employee.permanent_city
        ? employee.permanent_province
        : null,
      employee.permanent_postal_code,
      employee.permanent_country,
    ]
      .filter(Boolean)
      .join(", ") || (employee.permanent_address || "—");

  return (
    <div className="bg-white rounded-2xl border border-border p-6 shadow-xs space-y-4">
      <div className="flex items-center gap-3 border-b border-border pb-3">
        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-lg shadow-2xs">
          <i className="ri-map-pin-user-line" />
        </div>
        <div>
          <h3 className="text-xs font-black text-foreground uppercase tracking-wide">{$ui("Contact Channels & Residential Addresses")}</h3>
          <p className="text-[11px] text-muted-foreground font-medium">{$ui("Registered living addresses, primary telecommunications, and next-of-kin emergency contact")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Work Email */}
        <div>
          <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Primary Email")}</label>
          {editing ? (
            <input
              type="email"
              value={isPhoneSyntheticEmail(form.email) ? "" : form.email || ""}
              placeholder={$ui("Email address")}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-input text-xs focus:outline-none focus:border-primary"
            />
          ) : (
            <p className="text-xs text-foreground font-bold truncate">
              {employee.email && !isPhoneSyntheticEmail(employee.email) ? employee.email : "—"}
            </p>
          )}
        </div>

        {/* Primary Phone */}
        <div>
          <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Primary Mobile Phone")}</label>
          {editing ? (
            <input
              value={form.phone || ""}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
            />
          ) : (
            <p className="text-xs text-foreground font-bold font-mono">{employee.phone || "—"}</p>
          )}
        </div>

        {/* Home Phone */}
        <div>
          <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Home Phone Number")}</label>
          {editing ? (
            <input
              value={form.home_phone || ""}
              onChange={(e) => setForm({ ...form, home_phone: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
            />
          ) : (
            <p className="text-xs text-foreground font-bold font-mono">{employee.home_phone || "—"}</p>
          )}
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Telegram Username")}</label>
          {editing ? (
            <input value={form.telegram_username || ""} placeholder={$ui("@username")} onChange={(e) => setForm({ ...form, telegram_username: e.target.value.replace(/^@+/, "") })} className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary" />
          ) : <p className="text-xs text-foreground font-bold">{employee.telegram_username ? $ui("@{{value0}}", { value0: (employee.telegram_username.replace(/^@+/, "")) }) : "—"}</p>}
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Telegram ID / Chat ID")}</label>
          {editing ? (
            <input value={form.telegram_chat_id || ""} placeholder={$ui("Filled after employee starts the bot")} onChange={(e) => setForm({ ...form, telegram_chat_id: e.target.value.trim() })} className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary" />
          ) : <p className="text-xs text-foreground font-bold font-mono">{employee.telegram_chat_id || $ui("Not connected")}</p>}
          {editing && <p className="mt-1 text-[10px] text-muted-foreground">{$ui("The employee must start the HRM_OPS bot to link automatically by username.")}</p>}
        </div>

        {/* Current Address */}
        <div className="md:col-span-3">
          <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Current Living Address")}</label>
          {editing ? (
            <input
              placeholder={$ui("Current Street / Village / Sangkat / City address")}
              value={form.current_address || ""}
              onChange={(e) => setForm({ ...form, current_address: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-input text-xs focus:outline-none focus:border-primary"
            />
          ) : (
            <p className="text-xs text-foreground font-medium leading-relaxed bg-muted p-2.5 rounded-xl border border-border">
              <i className="ri-map-pin-line text-primary mr-1.5" />
              {employee.current_address || employee.permanent_address || "—"}
            </p>
          )}
        </div>

        {/* Permanent Address */}
        <div className="md:col-span-3">
          <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Permanent Registered Address")}</label>
          {editing ? (
            <input
              placeholder={$ui("Street / Village / Sangkat / City address")}
              value={form.permanent_address || ""}
              onChange={(e) => setForm({ ...form, permanent_address: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-input text-xs focus:outline-none focus:border-primary"
            />
          ) : (
            <p className="text-xs text-foreground font-medium leading-relaxed bg-muted p-2.5 rounded-xl border border-border">
              <i className="ri-home-4-line text-primary mr-1.5" />
              {fullAddress}
            </p>
          )}
        </div>

        {/* Emergency Contact */}
        <ProfileEmergencyContactFields
          employee={employee}
          form={form}
          setForm={setForm}
          editing={editing}
        />
      </div>
    </div>
  );
});
