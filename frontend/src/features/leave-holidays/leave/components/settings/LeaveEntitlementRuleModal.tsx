import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect } from "react";
import type { LeaveEntitlementRule } from "../../services/leaveEntitlementRuleService";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";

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
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-100 font-sans">
      <div className="bg-white border border-border rounded-xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl">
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
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
          >
            <AppIcon className="ri-close-line size-4" />
          </Button>
        </div>

        {/* Content / Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Code & Status */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-foreground">
                {$ui("Rule Code")}<span className="text-rose-500">*</span>
              </label>
              {isView ? (
                <div className="px-3 py-1.5 bg-muted border border-border rounded font-bold text-foreground">
                  {rule?.code}
                </div>
              ) : (
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={$ui("e.g. Expat, Local, Executive")}
                  className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary shadow-xs"
                />
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-foreground">{$ui("Status")}</label>
              {isView ? (
                <div className="px-3 py-1.5 bg-muted border border-border rounded">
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
                  className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary shadow-xs cursor-pointer"
                >
                  <option value="Active">{$ui("Active")}</option>
                  <option value="Disabled">{$ui("Disabled")}</option>
                </select>
              )}
            </div>
          </div>

          {/* Applicable Leave Types */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              {$ui("Applicable Leave Type Codes")}<span className="text-rose-500">*</span>
            </label>
            <div className="p-3 bg-muted/40 border border-border rounded-lg flex flex-wrap gap-2">
              {availableLeaveCodes.map((c) => {
                const isSelected = selectedCodes.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={isView}
                    onClick={() => handleToggleCode(c)}
                    className={`px-2.5 py-1 rounded font-mono font-bold text-xs transition-all flex items-center gap-1.5 ${
                      isSelected
                        ? "bg-primary text-primary-foreground shadow-2xs"
                        : "bg-white text-muted-foreground border border-border"
                    } ${!isView ? "cursor-pointer hover:border-primary" : "cursor-default"}`}
                  >
                    <AppIcon
                      className={
                        isSelected ? "ri-checkbox-circle-fill size-3.5" : "ri-checkbox-blank-circle-line size-3.5"
                      }
                    />
                    <span>{c}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-muted-foreground">
              {$ui("Selected codes:")} {selectedCodes.join(", ") || $ui("None")}
            </p>
          </div>

          {/* Remark */}
          <div className="space-y-1">
            <label className="block text-xs font-medium text-foreground">{$ui("Remark / Description")}</label>
            {isView ? (
              <div className="p-2.5 bg-muted border border-border rounded text-foreground font-medium">
                {rule?.remark || $ui("No remark provided.")}
              </div>
            ) : (
              <textarea
                rows={2}
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder={$ui("e.g. For expatriates only / Applicable for all Cambodian employees")}
                className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary shadow-xs"
              />
            )}
          </div>

          {/* Total Employees */}
          {isView && rule && (
            <div className="p-2.5 bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 rounded-lg flex items-center justify-between">
              <span className="text-xs font-bold text-primary dark:text-blue-300">{$ui("Assigned Employees:")}</span>
              <span className="font-mono font-extrabold text-sm text-primary dark:text-blue-300">
                {rule.total_employee ?? 0} {$ui("Employees")}
              </span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-3 flex justify-end gap-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
            >
              {isView ? $ui("Close") : $ui("Cancel")}
            </Button>
            {!isView && (
              <Button
                type="submit"
                size="sm"
                disabled={saving || !code.trim() || selectedCodes.length === 0}
              >
                {saving ? $ui("Saving...") : mode === "create" ? $ui("Create Rule") : $ui("Save Changes")}
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
