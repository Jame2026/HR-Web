import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { cn } from "@/lib/utils";
import { AppIcon } from "@/shared/components/ui/app-icon";
import React, { useEffect, useMemo, useState } from "react";
import type {
  LeaveEntitlementRule,
  LeaveEntitlementSetting,
  LeaveEntitlementTargetType,
} from "../../services/leaveEntitlementRuleService";
import { fetchLeaveSettings, type LeaveTypeSetting } from "../../services/leaveSettingsService";
import { LeaveFormShell } from "../form/LeaveFormShell";
import { LeaveEntitlementAddModal } from "./LeaveEntitlementAddModal";
import { LeaveEntitlementEmployeesTab, type EntitlementEmployee } from "./LeaveEntitlementEmployeesTab";
import { ADD_BUTTON_CLASS, FORM_INPUT_CLASS, FormRow, FormSelect, LeaveTypeSectionCard } from "./LeaveTypeFormControls";

interface LeaveEntitlementRuleFormProps {
  rule: LeaveEntitlementRule | null;
  employees: EntitlementEmployee[];
  onSave: (rule: Omit<LeaveEntitlementRule, "id"> & { id?: string }) => Promise<void>;
  onBack: () => void;
}

type RuleFormTab = "entitlements" | "employees";

const FORM_ID = "leave-entitlement-rule-form";

function formatDays(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100);
}

export const LeaveEntitlementRuleForm: React.FC<LeaveEntitlementRuleFormProps> = ({ rule, employees, onSave, onBack }) => {
  const $ui = useAppUiText();
  const [code, setCode] = useState(rule?.code ?? "");
  const [name, setName] = useState(rule?.name ?? "");
  const [remark, setRemark] = useState(rule?.remark ?? "");
  const [status, setStatus] = useState<"Active" | "Disabled">(rule?.status ?? "Active");
  const [entitlements, setEntitlements] = useState<LeaveEntitlementSetting[]>(rule?.entitlements ?? []);
  const [targetType, setTargetType] = useState<LeaveEntitlementTargetType>(
    (rule?.target_criteria && "type" in rule.target_criteria ? rule.target_criteria.type : undefined) ?? "all"
  );
  const [targetValues, setTargetValues] = useState<string[]>(
    rule?.target_criteria && "values" in rule.target_criteria ? rule.target_criteria.values : []
  );
  const [tab, setTab] = useState<RuleFormTab>("entitlements");
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeSetting[]>([]);
  const [editing, setEditing] = useState<{ index: number | null } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetchLeaveSettings()
      .then((items) => {
        if (active) setLeaveTypes(items.filter((item) => item.is_active !== false));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const typeName = useMemo(() => {
    const map = new Map(leaveTypes.map((item) => [item.code.toUpperCase(), item.name]));
    return (leaveCode: string) => map.get(leaveCode.toUpperCase()) ?? leaveCode;
  }, [leaveTypes]);

  const editingSetting = editing && editing.index !== null ? entitlements[editing.index] : null;
  const leaveTypeOptions = useMemo(() => {
    const used = new Set(entitlements.map((item) => item.leave_type_code.toUpperCase()));
    return leaveTypes
      .filter(
        (item) =>
          !used.has(item.code.toUpperCase()) ||
          item.code.toUpperCase() === editingSetting?.leave_type_code.toUpperCase()
      )
      .map((item) => ({ value: item.code.toUpperCase(), label: `${item.name} (${item.code.toUpperCase()})` }));
  }, [leaveTypes, entitlements, editingSetting]);

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        id: rule?.id,
        code: code.trim(),
        name: name.trim(),
        remark: remark.trim(),
        status,
        leave_type_codes: entitlements.length
          ? entitlements.map((item) => item.leave_type_code)
          : rule?.leave_type_codes ?? [],
        total_employee: rule?.total_employee ?? 0,
        target_criteria: { type: targetType, values: targetType === "all" ? [] : targetValues },
        entitlements,
      });
    } finally {
      setSaving(false);
    }
  };

  const tabs: ReadonlyArray<{ id: RuleFormTab; label: string }> = [
    { id: "entitlements", label: "Entitlement Setting" },
    { id: "employees", label: "Employees" },
  ];

  return (
    <LeaveFormShell
      formId={FORM_ID}
      title={rule ? "Edit Leave Entitlement Rule" : "Create Leave Entitlement Rule"}
      onBack={onBack}
      onSubmit={handleSubmit}
      isSuperAdmin={false}
      pageClassName="leave-type-form-page"
      hideMobileDrawerTab
    >
      <div className="w-full pb-4">
        <div className="space-y-8 rounded-xl border border-slate-200 bg-white px-5 py-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-border dark:bg-card sm:px-8 sm:py-8">
          <LeaveTypeSectionCard title="Leave Entitlement Rule Info">
            <div className="space-y-4">
              <FormRow label="Rule Code" required htmlFor="entitlement-rule-code">
                <input
                  id="entitlement-rule-code"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={$ui("e.g. Expat, Local, Executive")}
                  className={FORM_INPUT_CLASS}
                />
              </FormRow>
              <FormRow label="Rule Name" required htmlFor="entitlement-rule-name">
                <input
                  id="entitlement-rule-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={$ui("e.g. Expatriate Entitlement Rule")}
                  className={FORM_INPUT_CLASS}
                />
              </FormRow>
              <FormRow label="Status" htmlFor="entitlement-rule-status">
                <FormSelect
                  id="entitlement-rule-status"
                  value={status}
                  onChange={(val) => setStatus(val as "Active" | "Disabled")}
                  options={[
                    { value: "Active", label: "Active" },
                    { value: "Disabled", label: "Disabled" },
                  ]}
                />
              </FormRow>
              <FormRow label="Remark" htmlFor="entitlement-rule-remark" alignTop>
                <textarea
                  id="entitlement-rule-remark"
                  rows={3}
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  placeholder={$ui("Remark")}
                  className={cn(FORM_INPUT_CLASS, "h-auto resize-y py-2")}
                />
              </FormRow>
            </div>
          </LeaveTypeSectionCard>

          <div role="tablist" aria-label={$ui("Leave entitlement rule")} className="flex gap-6 border-b border-slate-200 dark:border-border">
            {tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`entitlement-rule-tab-${item.id}`}
                  aria-selected={active}
                  aria-controls={`entitlement-rule-panel-${item.id}`}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "-mb-px inline-flex cursor-pointer items-center border-b-2 pb-2.5 text-[13px] font-medium transition-colors",
                    active
                      ? "border-[#2F80C8] text-[#2F80C8]"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  )}
                >
                  {$ui(item.label)}
                </button>
              );
            })}
          </div>

          {tab === "entitlements" ? (
            <div role="tabpanel" id="entitlement-rule-panel-entitlements" aria-labelledby="entitlement-rule-tab-entitlements">
              <LeaveTypeSectionCard title="Entitlement Setting Info">
                <div className="space-y-3">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setEditing({ index: null })}
                      disabled={leaveTypes.length > 0 && leaveTypeOptions.length === 0}
                      className={ADD_BUTTON_CLASS}
                    >
                      <AppIcon className="ri-add-circle-line text-sm" />
                      <span>{$ui("Add Entitlement")}</span>
                    </button>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-border">
                    <table className="w-full border-collapse text-[13px]">
                      <thead>
                        <tr className="bg-[#fafafa] text-left text-xs text-slate-800 dark:bg-muted dark:text-slate-200">
                          <th className="w-14 border-b border-slate-200 px-3 py-2 font-semibold">{$ui("No.")}</th>
                          <th className="border-b border-slate-200 px-3 py-2 font-semibold">{$ui("Leave Type")}</th>
                          <th className="border-b border-slate-200 px-3 py-2 font-semibold">{$ui("Entitlement")}</th>
                          <th className="w-20 border-b border-slate-200 px-3 py-2" />
                        </tr>
                      </thead>
                      <tbody>
                        {entitlements.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-3 py-2.5 text-center text-[13px] font-semibold text-slate-800 dark:text-slate-200">
                              {$ui("No records found")}
                            </td>
                          </tr>
                        ) : (
                          entitlements.map((item, index) => (
                            <tr key={item.leave_type_code} className="border-b border-slate-100 align-top last:border-b-0 dark:border-border">
                              <td className="px-3 py-2 text-slate-800 dark:text-slate-200">{index + 1}</td>
                              <td className="px-3 py-2 text-slate-800 dark:text-slate-200">
                                {typeName(item.leave_type_code)}
                                <span className="ml-1.5 text-slate-400">{item.leave_type_code}</span>
                              </td>
                              <td className="space-y-0.5 px-3 py-2 text-slate-600 dark:text-slate-300">
                                {item.bands.map((band, bandIndex) => (
                                  <div key={bandIndex}>
                                    {band.to_month === 0
                                      ? $ui("From month {{from}}", { from: band.from_month })
                                      : $ui("Month {{from}}–{{to}}", { from: band.from_month, to: band.to_month })}
                                    {": "}
                                    {$ui("{{annual}} / year · {{monthly}} / month", {
                                      annual: formatDays(band.annual_days),
                                      monthly: formatDays(band.monthly_days),
                                    })}
                                    {band.max_request_monthly > 0 &&
                                      ` · ${$ui("max {{days}} / month", { days: formatDays(band.max_request_monthly) })}`}
                                  </div>
                                ))}
                              </td>
                              <td className="px-3 py-2">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEditing({ index })}
                                    aria-label={$ui("Edit")}
                                    title={$ui("Edit")}
                                    className="cursor-pointer text-[#2F80C8] hover:text-[#266eb0]"
                                  >
                                    <AppIcon className="ri-edit-line text-base" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEntitlements((prev) => prev.filter((_, i) => i !== index))}
                                    aria-label={$ui("Remove")}
                                    title={$ui("Remove")}
                                    className="cursor-pointer text-slate-500 hover:text-rose-500"
                                  >
                                    <AppIcon className="ri-delete-bin-line text-base" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-[12px] text-slate-500">
                    {$ui("Leave balances use these days for the employees this rule covers. When several rules match, the most specific one is used.")}
                  </p>
                </div>
              </LeaveTypeSectionCard>
            </div>
          ) : (
            <div role="tabpanel" id="entitlement-rule-panel-employees" aria-labelledby="entitlement-rule-tab-employees">
              <LeaveEntitlementEmployeesTab
                targetType={targetType}
                values={targetValues}
                onTargetTypeChange={setTargetType}
                onValuesChange={setTargetValues}
                employees={employees}
              />
            </div>
          )}

          <div className="flex items-center gap-2.5 border-t border-slate-200 pt-5 dark:border-border">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-[#2F80C8] px-4 text-xs font-medium text-white transition-colors hover:bg-[#266eb0] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <AppIcon className={saving ? "ri-loader-4-line animate-spin text-sm" : "ri-save-line text-sm"} />
              <span>{$ui(saving ? "Saving..." : "Save")}</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              disabled={saving}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-slate-200 px-4 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-700 dark:text-slate-300"
            >
              <AppIcon className="ri-close-line text-sm" />
              <span>{$ui("Discard")}</span>
            </button>
          </div>
        </div>
      </div>

      {editing && (
        <LeaveEntitlementAddModal
          initial={editingSetting}
          leaveTypeOptions={leaveTypeOptions}
          onClose={() => setEditing(null)}
          onDone={(setting) => {
            setEntitlements((prev) =>
              editing.index === null ? [...prev, setting] : prev.map((item, i) => (i === editing.index ? setting : item))
            );
            setEditing(null);
          }}
        />
      )}
    </LeaveFormShell>
  );
};
