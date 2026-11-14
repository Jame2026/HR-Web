import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect } from "react";
import type { LeaveEntitlementRule } from "../../services/leaveEntitlementRuleService";

interface LeaveEntitlementRuleModalProps {
  isOpen?: boolean;
  mode: "view" | "edit" | "create";
  rule: LeaveEntitlementRule | null;
  availableLeaveCodes: string[];
  totalEmployeesCount?: number;
  onClose: () => void;
  onSave?: (rule: Omit<LeaveEntitlementRule, "id"> & { id?: string }) => Promise<void>;
  onToggleStatus?: (id: string) => void;
  onDelete?: (id: string, name: string) => void;
}

export const LeaveEntitlementRuleModal: React.FC<LeaveEntitlementRuleModalProps> = ({
  isOpen = true,
  mode,
  rule,
  availableLeaveCodes,
  totalEmployeesCount = 0,
  onClose,
  onSave,
}) => {
  const $ui = useAppUiText();
  const [code, setCode] = useState(rule?.code || "");
  const [name, setName] = useState(rule?.name || "");
  const [remark, setRemark] = useState(rule?.remark || "");
  const [selectedCodes, setSelectedCodes] = useState<string[]>(
    rule?.leave_type_codes || ["AL", "SL", "SP", "ML", "CL"]
  );
  const [status, setStatus] = useState<"Active" | "Disabled">(rule?.status || "Active");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCode(rule?.code || "");
      setName(rule?.name || "");
      setRemark(rule?.remark || "");
      setSelectedCodes(rule?.leave_type_codes || ["AL", "SL", "SP", "ML", "CL"]);
      setStatus(rule?.status || "Active");
    }
  }, [isOpen, rule]);

  if (!isOpen) return null;

  const isView = mode === "view";

  const handleToggleCode = (c: string) => {
    if (isView) return;
    setSelectedCodes((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSave) return;
    setSaving(true);
    try {
      await onSave({
        id: rule?.id,
        code: code.trim(),
        name: name.trim() || `${code.trim()} Entitlement Rule`,
        leave_type_codes: selectedCodes,
        total_employee: rule?.total_employee ?? 0,
        remark: remark.trim(),
        status,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-100">
      <div className="bg-white border border-border rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded bg-primary text-primary-foreground font-mono font-bold text-xs">
              {isView ? $ui("VIEW RULE") : mode === "create" ? $ui("NEW RULE") : $ui("EDIT RULE")}
            </span>
            <h3 className="font-bold text-sm text-foreground">
              {isView
                ? $ui("{{value0}} Entitlement Rule", { value0: (rule?.code || "Leave") })
                : mode === "create"
                ? $ui("Create Entitlement Rule")
                : $ui("Edit {{value0}} Entitlement Rule", { value0: (rule?.code || "") })}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Content / Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {/* Code & Status */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-foreground">{$ui("Rule Code")}<span className="text-rose-500">*</span>
              </label>
              {isView ? (
                <div className="p-2 bg-muted border border-border rounded-lg font-bold text-foreground">
                  {rule?.code}
                </div>
              ) : (
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={$ui("e.g. Expat, Local, Executive")}
                  className="w-full px-2.5 py-1.5 bg-white border border-input rounded-lg font-semibold text-foreground focus:outline-none focus:border-primary"
                />
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-foreground">{$ui("Status")}</label>
              {isView ? (
                <div className="p-2 bg-muted border border-border rounded-lg">
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold text-[10.5px] ${
                      rule?.status === "Active"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {rule?.status}
                  </span>
                </div>
              ) : (
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "Active" | "Disabled")}
                  className="w-full px-2.5 py-1.5 bg-white border border-input rounded-lg font-semibold text-foreground focus:outline-none focus:border-primary cursor-pointer"
                >
                  <option value="Active">{$ui("Active")}</option>
                  <option value="Disabled">{$ui("Disabled")}</option>
                </select>
              )}
            </div>
          </div>

          {/* Applicable Leave Types */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-foreground">{$ui("Applicable Leave Type Codes")}<span className="text-rose-500">*</span>
            </label>
            <div className="p-3 bg-muted border border-border rounded-xl flex flex-wrap gap-2">
              {availableLeaveCodes.map((c) => {
                const isSelected = selectedCodes.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={isView}
                    onClick={() => handleToggleCode(c)}
                    className={`px-2.5 py-1 rounded-lg font-mono font-bold text-xs transition-all flex items-center gap-1.5 ${
                      isSelected
                        ? "bg-primary text-primary-foreground shadow-2xs"
                        : "bg-white text-muted-foreground border border-border"
                    } ${!isView ? "cursor-pointer hover:scale-102" : "cursor-default"}`}
                  >
                    <i
                      className={
                        isSelected ? "ri-checkbox-circle-fill text-xs" : "ri-checkbox-blank-circle-line text-xs"
                      }
                    />
                    <span>{c}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-muted-foreground">{$ui("Selected codes:")}{selectedCodes.join(", ") || $ui("None")}
            </p>
          </div>

          {/* Remark */}
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-foreground">{$ui("Remark / Description")}</label>
            {isView ? (
              <div className="p-2.5 bg-muted border border-border rounded-lg text-foreground font-medium">
                {rule?.remark || $ui("No remark provided.")}
              </div>
            ) : (
              <textarea
                rows={2}
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder={$ui("e.g. For expatriates only / Applicable for all Cambodian employees")}
                className="w-full px-2.5 py-1.5 bg-white border border-input rounded-lg text-foreground focus:outline-none focus:border-primary"
              />
            )}
          </div>

          {/* Total Employees */}
          {isView && rule && (
            <div className="p-2.5 bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 rounded-xl flex items-center justify-between">
              <span className="text-[11px] font-bold text-primary dark:text-blue-300">{$ui("Assigned Employees:")}</span>
              <span className="font-mono font-extrabold text-sm text-primary dark:text-blue-300">
                {rule.total_employee ?? 0}{$ui("Employees")}</span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-2 flex justify-end gap-2 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl border border-border text-foreground text-xs font-bold hover:bg-accent cursor-pointer"
            >
              {isView ? $ui("Close") : $ui("Cancel")}
            </button>
            {!isView && (
              <button
                type="submit"
                disabled={saving || !code.trim() || selectedCodes.length === 0}
                className="px-4 py-1.5 rounded-xl bg-primary hover:bg-primary text-primary-foreground text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
              >
                {saving ? $ui("Saving...") : mode === "create" ? $ui("Create Rule") : $ui("Save Changes")}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
