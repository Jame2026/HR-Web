import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BasicInfoSectionProps } from "./types";
import { formatDMY } from "../../../dateUtils";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

export const ProfileDemographicFields = memo(function ProfileDemographicFields({
  employee,
  form,
  setForm,
  editing,
}: BasicInfoSectionProps) {
  const $ui = useAppUiText();
  return (
    <>
      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Gender")}</label>
        {editing ? (
          <select
            value={form.gender || "Male"}
            onChange={(e) => setForm({ ...form, gender: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
          >
            <option value="Male">{$ui("Male")}</option>
            <option value="Female">{$ui("Female")}</option>
            <option value="Other">{$ui("Other")}</option>
          </select>
        ) : (
          <p className="text-xs text-foreground font-bold">{employee.gender || "—"}</p>
        )}
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Date of Birth")}</label>
        {editing ? (
          <DatePickerDMY
            value={form.date_of_birth || ""}
            onChange={(iso) => setForm({ ...form, date_of_birth: iso })}
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
          />
        ) : (
          <p className="text-xs text-foreground font-mono font-bold">
            {$ui(formatDMY(employee.date_of_birth))}
          </p>
        )}
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Marital Status")}</label>
        {editing ? (
          <select
            value={form.marital_status || "Single"}
            onChange={(e) => setForm({ ...form, marital_status: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
          >
            <option value="Single">{$ui("Single")}</option>
            <option value="Married">{$ui("Married")}</option>
            <option value="Divorced">{$ui("Divorced")}</option>
            <option value="Widowed">{$ui("Widowed")}</option>
          </select>
        ) : (
          <p className="text-xs text-foreground font-bold">{employee.marital_status || $ui("Single")}</p>
        )}
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Nationality")}</label>
        {editing ? (
          <input
            value={form.nationality || "Khmer"}
            onChange={(e) => setForm({ ...form, nationality: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
          />
        ) : (
          <p className="text-xs text-foreground font-bold">{employee.nationality || $ui("Khmer")}</p>
        )}
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Religion")}</label>
        {editing ? (
          <input
            value={form.religion || "None"}
            onChange={(e) => setForm({ ...form, religion: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
          />
        ) : (
          <p className="text-xs text-foreground font-bold">{employee.religion || $ui("None")}</p>
        )}
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Blood Group")}</label>
        {editing ? (
          <select
            value={form.blood_group || "None"}
            onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
          >
            <option value="None">{$ui("None")}</option>
            <option value="A+">A+</option>
            <option value="A-">A-</option>
            <option value="B+">B+</option>
            <option value="B-">B-</option>
            <option value="AB+">{$ui("AB+")}</option>
            <option value="AB-">{$ui("AB-")}</option>
            <option value="O+">O+</option>
            <option value="O-">O-</option>
          </select>
        ) : (
          <p className="text-xs text-foreground font-bold">{employee.blood_group || $ui("None")}</p>
        )}
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Resident Status")}</label>
        {editing ? (
          <select
            value={form.is_resident !== false ? "resident" : "non-resident"}
            onChange={(e) => setForm({ ...form, is_resident: e.target.value === "resident" })}
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
          >
            <option value="resident">{$ui("Resident Taxpayer")}</option>
            <option value="non-resident">{$ui("Non-Resident")}</option>
          </select>
        ) : (
          <span
            className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded ${
              employee.is_resident !== false
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-amber-50 text-amber-700 border border-amber-200"
            }`}
          >
            {employee.is_resident !== false ? $ui("Resident Taxpayer") : $ui("Non-Resident")}
          </span>
        )}
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Fringe Benefit")}</label>
        {editing ? (
          <select
            value={form.fringe_benefit ? "eligible" : "none"}
            onChange={(e) => setForm({ ...form, fringe_benefit: e.target.value === "eligible" })}
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
          >
            <option value="none">{$ui("None")}</option>
            <option value="eligible">{$ui("Eligible")}</option>
          </select>
        ) : (
          <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-muted text-foreground border border-border">
            {employee.fringe_benefit ? $ui("Eligible") : $ui("None")}
          </span>
        )}
      </div>
    </>
  );
});
