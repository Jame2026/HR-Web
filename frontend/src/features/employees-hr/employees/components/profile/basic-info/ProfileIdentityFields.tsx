import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BasicInfoSectionProps } from "./types";

export const ProfileIdentityFields = memo(function ProfileIdentityFields({
  employee,
  form,
  setForm,
  editing,
}: BasicInfoSectionProps) {
  const $ui = useAppUiText();

  const handleTitleChange = (title: string) => {
    const gender = title === "Mr" ? "Male" : title === "Mrs" || title === "Ms" ? "Female" : form.gender;
    setForm({ ...form, title, gender });
  };

  return (
    <>
      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Title")}</label>
        {editing ? (
          <select
            value={form.title || "Mr"}
            onChange={(e) => handleTitleChange(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
          >
            <option value="Mr">{$ui("Mr")}</option>
            <option value="Mrs">{$ui("Mrs")}</option>
            <option value="Ms">{$ui("Ms")}</option>
          </select>
        ) : (
          <p className="text-xs text-foreground font-bold">{employee.title || $ui("Mr")}</p>
        )}
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("First Name")}</label>
        {editing ? (
          <input
            value={form.first_name || ""}
            onChange={(e) => setForm({ ...form, first_name: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
          />
        ) : (
          <p className="text-xs text-foreground font-bold">{employee.first_name}</p>
        )}
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Last Name")}</label>
        {editing ? (
          <input
            value={form.last_name || ""}
            onChange={(e) => setForm({ ...form, last_name: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
          />
        ) : (
          <p className="text-xs text-foreground font-bold">{employee.last_name}</p>
        )}
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Khmer Name (ឈ្មោះជាភាសាខ្មែរ)")}</label>
        {editing ? (
          <input
            value={form.kh_name || ""}
            onChange={(e) => setForm({ ...form, kh_name: e.target.value })}
            placeholder="ឈ្មោះជាភាសាខ្មែរ"
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
          />
        ) : (
          <p className="text-xs text-primary font-bold font-sans">
            {employee.kh_name || "—"}
          </p>
        )}
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Display Name")}</label>
        {editing ? (
          <input
            value={form.display_name || ""}
            onChange={(e) => setForm({ ...form, display_name: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
          />
        ) : (
          <p className="text-xs text-foreground font-bold">{employee.display_name || "—"}</p>
        )}
      </div>

    </>
  );
});
