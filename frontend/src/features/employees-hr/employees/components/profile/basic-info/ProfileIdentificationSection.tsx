import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BasicInfoSectionProps } from "./types";
import type { EmployeeIdentificationItem } from "../../../types";
import { extractMachinePin } from "@/lib/biometricUtils";
import { ProfilePrimaryIdCard } from "./ProfilePrimaryIdCard";
import { ProfileNssfCard } from "./ProfileNssfCard";

export const ProfileIdentificationSection = memo(function ProfileIdentificationSection({
  employee,
  form,
  setForm,
  editing,
}: BasicInfoSectionProps) {
  const $ui = useAppUiText();
  const identifications: EmployeeIdentificationItem[] =
    (editing ? form.identifications : employee.identifications) as EmployeeIdentificationItem[] ||
    (employee.identifications as EmployeeIdentificationItem[]) ||
    [];

  const primaryId =
    identifications[0] || {
      identification_type: "National ID Card",
      identification_number:
        (editing ? form.national_id_number : employee.national_id_number) || "—",
      expiration_date: "—",
    };

  const handleUpdatePrimaryId = (
    field: keyof EmployeeIdentificationItem,
    val: string
  ) => {
    const currentList = [...identifications];
    const existing = currentList[0] || {
      identification_type: "National ID Card",
      identification_number: form.national_id_number || "",
      expiration_date: "",
    };
    const updatedFirst = { ...existing, [field]: val };
    const updatedList = [updatedFirst, ...currentList.slice(1)];
    setForm((prev) => ({
      ...prev,
      identifications: updatedList,
      national_id_number:
        field === "identification_number" ? val : prev.national_id_number,
    }));
  };

  return (
    <div className="bg-white rounded-2xl border border-border p-6 shadow-xs space-y-4">
      <div className="flex items-center gap-3 border-b border-border pb-3">
        <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center text-lg shadow-2xs">
          <i className="ri-id-card-line" />
        </div>
        <div>
          <h3 className="text-xs font-black text-foreground uppercase tracking-wide">{$ui("Official Identification & Credentials")}</h3>
          <p className="text-[11px] text-muted-foreground font-medium">{$ui("National ID records, staff identifier, biometric credentials, NSSF, and tax filings")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {/* 1. Primary ID */}
        <ProfilePrimaryIdCard
          primaryId={primaryId}
          nationalIdNumber={form.national_id_number || employee.national_id_number}
          editing={editing}
          onUpdate={handleUpdatePrimaryId}
        />

        {/* 2. Staff ID */}
        <div className="p-3.5 rounded-xl border border-border bg-muted">
          <span className="text-[10px] font-black uppercase text-muted-foreground tracking-wider block mb-1">{$ui("Staff ID / Code")}</span>
          <p className="text-xs font-mono font-black text-primary">
            {employee.employee_code || "006"}
          </p>
          <span className="inline-block text-[9px] font-bold px-1.5 py-0.2 rounded bg-blue-100 text-blue-900 mt-1">{$ui("System ID")}</span>
        </div>

        {/* 3. Biometric PIN */}
        <div className="p-3.5 rounded-xl border border-border bg-muted">
          <span className="text-[10px] font-black uppercase text-muted-foreground tracking-wider block mb-1">{$ui("Biometric PIN / Machine ID")}</span>
          {editing ? (
            <div className="space-y-1">
              <input
                type="text"
                placeholder="e.g. 00000006"
                value={form.biometric_user_id || ""}
                onChange={(e) => setForm({ ...form, biometric_user_id: e.target.value })}
                className="w-full px-2 py-1 rounded-lg border border-input text-xs font-mono font-bold focus:outline-none focus:border-primary bg-white"
              />
              <span className="text-[10px] text-muted-foreground">{$ui("Terminal user pin")}</span>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-1.5 font-mono font-bold text-xs text-foreground">
                <i className="ri-fingerprint-line text-muted-foreground" />
                <span>{employee.biometric_user_id || $ui("Not Linked")}</span>
              </div>
              {employee.biometric_user_id && (
                <p className="text-[10px] text-indigo-600 font-mono mt-1 font-semibold">{$ui("Terminal:")}{$ui(extractMachinePin(employee.biometric_user_id))}
                </p>
              )}
            </>
          )}
        </div>

        {/* 4. NSSF Member ID */}
        <ProfileNssfCard
          employee={employee}
          form={form}
          setForm={setForm}
          editing={editing}
        />

        {/* 5. Tax Method / TIN */}
        <div className="p-3.5 rounded-xl border border-border bg-muted">
          <span className="text-[10px] font-black uppercase text-muted-foreground tracking-wider block mb-1">{$ui("Tax Method / TIN")}</span>
          {editing ? (
            <div className="space-y-1">
              <input
                type="text"
                placeholder={$ui("Tax ID (TIN)")}
                value={form.employee_tax_number || ""}
                onChange={(e) => setForm({ ...form, employee_tax_number: e.target.value })}
                className="w-full px-2 py-1 rounded-lg border border-input text-xs font-mono font-bold focus:outline-none focus:border-primary bg-white"
              />
              <span className="text-[10px] text-muted-foreground">{$ui("GDT tax code")}</span>
            </div>
          ) : (
            <>
              <p className="text-xs font-bold text-foreground font-mono">
                {employee.employee_tax_number || employee.tax_method || $ui("Resident")}
              </p>
              <p className="text-[10px] text-muted-foreground mt-1">{$ui("General Dept of Taxation")}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
});
