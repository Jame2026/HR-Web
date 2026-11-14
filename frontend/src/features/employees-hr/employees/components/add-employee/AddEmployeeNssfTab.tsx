import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useRef, useState, useCallback, useMemo } from "react";
import type { EmployeeFormState, EmployeeNssfInfo } from "../../types";
import { uploadMediaToS3 } from "@/lib/s3-storage";
import { toast } from "@/components/Toast";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

interface AddEmployeeNssfTabProps {
  form: EmployeeFormState;
  onChange: (field: keyof EmployeeFormState, value: any) => void;
}

export const AddEmployeeNssfTab = memo(function AddEmployeeNssfTab({
  form,
  onChange,
}: AddEmployeeNssfTabProps) {
  const $ui = useAppUiText();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const khName = form.kh_name || (form as any).khmer_name || "";
  const khParts = useMemo(() => khName.trim().split(/\s+/).filter(Boolean), [khName]);
  const defaultKhLast = khParts.length > 1 ? khParts[0] : (khParts[0] || "");
  const defaultKhFirst = khParts.length > 1 ? khParts.slice(1).join(" ") : (khParts[0] || "");

  const defaultIdentityCode = form.nssf_number || form.employee_code || form.national_id_number || "";
  const defaultJoiningDate = form.join_date || form.start_date || new Date().toISOString().slice(0, 10);

  const nssf: EmployeeNssfInfo = useMemo(() => ({
    register_nssf: Boolean(form.register_nssf || form.nssf_info?.register_nssf || form.nssf_number),
    identity_code: form.nssf_info?.identity_code || defaultIdentityCode,
    joining_date: form.nssf_info?.joining_date || defaultJoiningDate,
    first_name_latin: form.nssf_info?.first_name_latin || form.first_name || "",
    last_name_latin: form.nssf_info?.last_name_latin || form.last_name || "",
    first_name_kh: form.nssf_info?.first_name_kh || defaultKhFirst,
    last_name_kh: form.nssf_info?.last_name_kh || defaultKhLast,
    monthly_wage_type: form.nssf_info?.monthly_wage_type || "Formula",
    monthly_wage: form.nssf_info?.monthly_wage || "Taxable Salary",
    seniority_pension_fund: form.nssf_info?.seniority_pension_fund || "",
    remark: form.nssf_info?.remark || "",
    status: form.nssf_info?.status || "Active",
  }), [form, defaultIdentityCode, defaultJoiningDate, defaultKhFirst, defaultKhLast]);

  const isRegistered = Boolean(form.register_nssf || nssf.register_nssf);

  const updateNssf = useCallback((field: keyof EmployeeNssfInfo, value: any) => {
    onChange("nssf_info", { ...nssf, [field]: value });
    if (field === "identity_code") onChange("nssf_number", value);
  }, [nssf, onChange]);

  const handleToggleRegister = (checked: boolean) => {
    onChange("register_nssf", checked);
    onChange("nssf_info", { ...nssf, register_nssf: checked });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const media = await uploadMediaToS3(file, "employees/nssf");
      const current = form.payroll_attachments || [];
      const newAtt = {
        id: `att_${Date.now()}`,
        name: file.name,
        url: media.url,
        size: `${(file.size / 1024).toFixed(1)} KB`,
        uploaded_at: new Date().toISOString(),
      };
      onChange("payroll_attachments", [...current, newAtt]);
      toast(appUiText("Attachment Uploaded"), appUiText("{{value0}} saved successfully.", { value0: (file.name) }), "success");
    } catch (err: any) {
      toast(appUiText("Upload Failed"), err.message || appUiText("Could not upload attachment"), "error");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-2 pt-1">
        <label className="inline-flex items-center gap-2 text-xs font-normal text-foreground cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isRegistered}
            onChange={(e) => handleToggleRegister(e.target.checked)}
            className="w-4 h-4 rounded text-primary focus:ring-primary border-input cursor-pointer"
          />
          <span>{$ui("Register Nssf")}</span>
        </label>
      </div>

      {isRegistered && (
        <div className="space-y-4 pt-2 border-t border-border animate-in fade-in duration-150">
          <h3 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("NSSF Details")}</h3>
          <div className="space-y-3 max-w-xl">
            <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
              <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Identity Code")}<span className="text-rose-500">*</span>
              </label>
              <div className="sm:col-span-2">
                <input
                  type="text"
                  required={isRegistered}
                  value={nssf.identity_code || ""}
                  onChange={(e) => updateNssf("identity_code", e.target.value)}
                  placeholder={$ui("Identity Code of Worker")}
                  className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
              <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Joining Date")}</label>
              <div className="sm:col-span-2">
                <DatePickerDMY
                  value={nssf.joining_date || ""}
                  onChange={(iso) => updateNssf("joining_date", iso)}
                  className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
              <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Wage Type")}</label>
              <div className="sm:col-span-2">
                <select
                  value={nssf.monthly_wage_type || "Formula"}
                  onChange={(e) => updateNssf("monthly_wage_type", e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer"
                >
                  <option value="Formula">{$ui("Formula")}</option>
                  <option value="Gross Salary">{$ui("Gross Salary")}</option>
                  <option value="Net Salary">{$ui("Net Salary")}</option>
                  <option value="Fixed Rate">{$ui("Fixed Rate")}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
              <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Monthly Wage")}</label>
              <div className="sm:col-span-2">
                <select
                  value={nssf.monthly_wage || "Taxable Salary"}
                  onChange={(e) => updateNssf("monthly_wage", e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer"
                >
                  <option value="Taxable Salary">{$ui("Taxable Salary")}</option>
                  <option value="Basic Salary">{$ui("Basic Salary")}</option>
                  <option value="Gross Salary">{$ui("Gross Salary")}</option>
                  <option value="Actual Earnings">{$ui("Actual Earnings")}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 items-start gap-2">
              <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4 pt-1.5">{$ui("Remark")}</label>
              <div className="sm:col-span-2">
                <textarea
                  rows={2}
                  value={nssf.remark || ""}
                  onChange={(e) => updateNssf("remark", e.target.value)}
                  placeholder={$ui("Remark")}
                  className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ATTACHMENT INFO Section */}
      <div className="pt-6 border-t border-border space-y-4">
        <h3 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("Attachment Info")}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2 max-w-xl">
          <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Attachment")}</label>
          <div className="sm:col-span-2">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="w-full border border-dashed border-input rounded px-4 py-3 flex items-center justify-center gap-2 text-xs text-muted-foreground hover:border-primary hover:text-primary bg-white cursor-pointer transition-colors"
            >
              <i className="ri-upload-cloud-line text-sm" />
              <span>{uploading ? $ui("Uploading...") : $ui("Drop file here or")}</span>
              <span className="text-primary font-semibold underline">{$ui("Browse")}</span>
            </div>
            <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileUpload} />
          </div>
        </div>

        {Boolean(form.payroll_attachments?.length) && (
          <div className="sm:ml-[33.33%] space-y-1.5 max-w-sm pt-1">
            {form.payroll_attachments?.map((att, idx) => (
              <div
                key={att.url || idx}
                className="flex items-center justify-between px-2.5 py-1.5 bg-muted border border-border rounded text-xs text-foreground"
              >
                <div className="flex items-center gap-1.5 truncate">
                  <i className="ri-file-text-line text-muted-foreground" />
                  <span className="truncate">{att.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = (form.payroll_attachments || []).filter((_, i) => i !== idx);
                    onChange("payroll_attachments", next);
                  }}
                  className="text-muted-foreground hover:text-rose-500 ml-2 cursor-pointer"
                >
                  <i className="ri-close-line" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});
