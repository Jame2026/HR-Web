import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useId, useLayoutEffect, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDeferredTransitions } from "@/hooks/useDeferredTransitions";
import ScrollToTopButton from "@/components/ScrollToTopButton";
import { SIDEBAR_BREAKPOINT, SIDEBAR_WIDTH, useSidebar } from "@/components/layout/SidebarContext";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import type { LeaveEntitlementRule } from "../../services/leaveEntitlementRuleService";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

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

/** Change Status style control: 36px tall, 6px radius, sky focus ring. */
const CONTROL =
  "w-full px-3.5 h-[36px] border border-slate-200 dark:border-border rounded-[6px] bg-white dark:bg-background text-foreground text-sm focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]";

export const LeaveEntitlementRuleModal: React.FC<LeaveEntitlementRuleModalProps> = ({
  isOpen = true,
  mode,
  rule,
  availableLeaveCodes,
  onClose,
  onSave,
}) => {
  const $ui = useAppUiText();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const formScrollRef = useRef<HTMLFormElement>(null);
  const { collapsed } = useSidebar();
  const [isMobile, setIsMobile] = useState(window.innerWidth < SIDEBAR_BREAKPOINT);
  const transitionsOn = useDeferredTransitions();

  const [code, setCode] = useState(rule?.code || "");
  const [name, setName] = useState(rule?.name || "");
  const [remark, setRemark] = useState(rule?.remark || "");
  const [selectedCodes, setSelectedCodes] = useState<string[]>(
    rule?.leave_type_codes || ["AL", "SL", "SP", "ML", "CL"]
  );
  const [status, setStatus] = useState<"Active" | "Disabled">(rule?.status || "Active");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCode(rule?.code || "");
    setName(rule?.name || "");
    setRemark(rule?.remark || "");
    setSelectedCodes(rule?.leave_type_codes || ["AL", "SL", "SP", "ML", "CL"]);
    setStatus(rule?.status || "Active");
  }, [isOpen, rule]);

  useEffect(() => {
    if (!isOpen) return;
    const handleResize = () => setIsMobile(window.innerWidth < SIDEBAR_BREAKPOINT);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [isOpen]);

  // Lock the page before the panel's first paint; mirrors the Change Status / Exit shells.
  useLayoutEffect(() => {
    if (!isOpen) return;

    const body = document.body;
    const previousOverflow = body.style.overflow;
    const previousPaddingRight = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    requestAnimationFrame(() => dialogRef.current?.focus());

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPaddingRight;
    };
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const isView = mode === "view";

  const handleToggleCode = (c: string) => {
    if (isView) return;
    setSelectedCodes((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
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

  const leftOffset = isMobile ? 0 : collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded;

  const modalContent = (
    <>
      <div
        aria-hidden="true"
        className="fixed top-[calc(5rem+env(safe-area-inset-top,0px))] left-0 right-0 bottom-0 z-20 bg-white"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`change-status-form fixed top-[calc(5rem+env(safe-area-inset-top,0px))] bottom-0 right-0 z-30 flex flex-col overflow-hidden border-l border-border bg-white font-display text-xs outline-none ${transitionsOn ? "transition-[left] duration-300 ease-in-out" : ""}`}
        style={{ left: leftOffset }}
      >
        <div className="flex items-center justify-between px-6 sm:px-8 py-2.5 border-b border-border bg-white">
          <h1 id={titleId} className="text-base sm:text-lg font-bold text-foreground tracking-tight">
            {isView
              ? $ui("{{value0}} Entitlement Rule", { value0: (rule?.code || "Leave") })
              : mode === "create"
              ? $ui("Create Entitlement Rule")
              : $ui("Edit {{value0}} Entitlement Rule", { value0: (rule?.code || "") })}
          </h1>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-input bg-muted hover:bg-slate-200 text-xs font-medium text-foreground transition-colors cursor-pointer dark:bg-slate-800 dark:hover:bg-slate-700"
          >
            <i className="ri-arrow-left-s-line text-sm" />
            <span>{$ui("Back")}</span>
          </button>
        </div>

        <form
          ref={formScrollRef}
          onSubmit={handleSubmit}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white px-6 py-4 sm:px-8 sm:py-5"
        >
          <div className="w-full space-y-4">
            {/* 1. Entitlement Rule Info */}
            <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
              <h3 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">{$ui("ENTITLEMENT RULE INFO")}</h3>
              <div className="space-y-3">
                <FieldRow label={$ui("Rule Code")} required>
                  {isView ? (
                    <div className="flex h-[36px] items-center rounded-[6px] border border-slate-200 bg-muted px-3.5 text-sm font-semibold text-foreground dark:border-border">
                      {rule?.code}
                    </div>
                  ) : (
                    <input
                      type="text"
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder={$ui("e.g. Expat, Local, Executive")}
                      className={CONTROL}
                    />
                  )}
                </FieldRow>

                <FieldRow label={$ui("Status")}>
                  {isView ? (
                    <div className="flex h-[36px] items-center rounded-[6px] border border-slate-200 bg-muted px-3.5 dark:border-border">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                          rule?.status === "Active"
                            ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "bg-muted text-muted-foreground border border-border"
                        }`}
                      >
                        {rule?.status}
                      </span>
                    </div>
                  ) : (
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as "Active" | "Disabled")}
                      className={`${CONTROL} cursor-pointer`}
                    >
                      <option value="Active">{$ui("Active")}</option>
                      <option value="Disabled">{$ui("Disabled")}</option>
                    </select>
                  )}
                </FieldRow>

                {isView && rule && (
                  <FieldRow label={$ui("Assigned Employees:")}>
                    <div className="flex h-[36px] items-center rounded-[6px] border border-slate-200 bg-muted px-3.5 dark:border-border">
                      <span className="font-mono text-sm font-extrabold text-primary">
                        {rule.total_employee ?? 0} {$ui("Employees")}
                      </span>
                    </div>
                  </FieldRow>
                )}
              </div>
            </div>

            {/* 2. Applicable Leave Type Codes */}
            <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
              <h3 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">{$ui("APPLICABLE LEAVE TYPES")}</h3>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  {availableLeaveCodes.map((c) => {
                    const isSelected = selectedCodes.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        disabled={isView}
                        onClick={() => handleToggleCode(c)}
                        className={`flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 font-mono text-xs font-bold transition-all ${
                          isSelected
                            ? "bg-primary text-primary-foreground shadow-2xs"
                            : "border border-slate-200 bg-white text-muted-foreground dark:border-border dark:bg-background"
                        } ${!isView ? "cursor-pointer hover:border-[#0284c7]" : "cursor-default"}`}
                      >
                        <AppIcon
                          className={isSelected ? "ri-checkbox-circle-fill size-3.5" : "ri-checkbox-blank-circle-line size-3.5"}
                        />
                        <span>{c}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {$ui("Selected codes:")} {selectedCodes.join(", ") || $ui("None")}
                </p>
              </div>
            </div>

            {/* 3. Remark / Description */}
            <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
              <h3 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">{$ui("REMARK")}</h3>
              <FieldRow label={$ui("Remark / Description")}>
                {isView ? (
                  <div className="min-h-[36px] rounded-[6px] border border-slate-200 bg-muted px-3.5 py-2 text-sm font-medium text-foreground dark:border-border">
                    {rule?.remark || $ui("No remark provided.")}
                  </div>
                ) : (
                  <textarea
                    rows={4}
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                    placeholder={$ui("e.g. For expatriates only / Applicable for all Cambodian employees")}
                    className={`${CONTROL} h-auto resize-y py-2`}
                  />
                )}
              </FieldRow>
            </div>

            {/* Footer Actions */}
            <div className="pt-3 border-t border-border flex flex-wrap items-center gap-3">
              {isView ? (
                <Button type="button" variant="outline" size="lg" onClick={onClose} className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm">
                  <i className="ri-close-line text-base" />
                  <span>{$ui("Close")}</span>
                </Button>
              ) : (
                <>
                  <Button
                    type="submit"
                    size="lg"
                    disabled={saving || !code.trim() || selectedCodes.length === 0}
                    className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm"
                  >
                    {saving ? (
                      <>
                        <i className="ri-loader-4-line animate-spin text-base" />
                        <span>{$ui("Saving...")}</span>
                      </>
                    ) : (
                      <>
                        <i className="ri-save-line text-base" />
                        <span>{$ui("Save")}</span>
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={onClose}
                    disabled={saving}
                    className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
                  >
                    <i className="ri-close-line text-base" />
                    <span>{$ui("Discard")}</span>
                  </Button>
                </>
              )}
            </div>
          </div>
        </form>
        <ScrollToTopButton scrollContainerRef={formScrollRef} position="absolute" />
      </div>
    </>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : null;
};
