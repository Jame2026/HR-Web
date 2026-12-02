import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo, useState } from "react";
import type { BenefitPlan, Employee } from "../types";
import { initials } from "../constants";
import { formatEmployeePosition } from "@/shared/lib/employeeName";

interface BatchEnrollModalProps {
  isOpen: boolean;
  onClose: () => void;
  plans: BenefitPlan[];
  employees: Employee[];
  enrollForm: { plan_id: string };
  setEnrollForm: React.Dispatch<React.SetStateAction<{ plan_id: string }>>;
  enrollEmployeeIds: string[];
  setEnrollEmployeeIds: React.Dispatch<React.SetStateAction<string[]>>;
  saving: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export const BatchEnrollModal = memo(function BatchEnrollModal({
  isOpen,
  onClose,
  plans,
  employees,
  enrollForm,
  setEnrollForm,
  enrollEmployeeIds,
  setEnrollEmployeeIds,
  saving,
  onSubmit,
}: BatchEnrollModalProps) {
  const $ui = useAppUiText();
  const [search, setSearch] = useState("");

  if (!isOpen) return null;

  const selectedPlan = plans.find((p) => p.id === enrollForm.plan_id);
  const activePlans = plans.filter((p) => p.status === "active");
  const allSelected = enrollEmployeeIds.length === employees.length && employees.length > 0;

  const filtered = employees.filter((emp) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${emp.last_name} ${emp.first_name} ${emp.role || ""} ${emp.department || ""}`.toLowerCase().includes(q);
  });

  const toggle = (id: string) =>
    setEnrollEmployeeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      style={{ background: "rgba(15,23,42,0.55)", backdropFilter: "blur(6px)" }}
      onClick={() => !saving && onClose()}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl flex flex-col animate-in zoom-in-95 duration-150 max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Gradient Header ── */}
        <div
          className="px-8 pt-6 pb-5 relative overflow-hidden rounded-t-3xl flex-shrink-0"
          style={{ background: "linear-gradient(135deg,#1a2e5e 0%,#253C7D 60%,#3554a5 100%)" }}
        >
          <div className="absolute top-0 right-0 w-48 h-48 rounded-full opacity-10 pointer-events-none"
            style={{ background: "radial-gradient(circle,white,transparent)", transform: "translate(30%,-30%)" }} />

          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center"
                style={{ background: "rgba(255,255,255,0.15)" }}>
                <i className="ri-user-add-line text-white text-lg" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-white">{$ui("Enroll Employees")}</h3>
                <p className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.6)" }}>{$ui("Assign staff to a benefit plan")}</p>
              </div>
            </div>
            <button onClick={onClose} className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
              style={{ background: "rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.8)" }}>
              <i className="ri-close-line text-lg" />
            </button>
          </div>

          <div className="relative flex items-center gap-3 mt-4">
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold text-white"
              style={{ background: "rgba(255,255,255,0.12)" }}>
              <i className="ri-heart-pulse-line" />{activePlans.length}{$ui("Active Plans")}</span>
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold text-white"
              style={{ background: "rgba(255,255,255,0.12)" }}>
              <i className="ri-team-line" />{employees.length}{$ui("Eligible Staff")}</span>
            {enrollEmployeeIds.length > 0 && (
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold text-white"
                style={{ background: "rgba(255,255,255,0.22)" }}>
                <i className="ri-checkbox-circle-fill text-green-300" />{enrollEmployeeIds.length}{$ui("Selected")}</span>
            )}
          </div>
        </div>

        {/* ── Scrollable Body ── */}
        <form onSubmit={onSubmit} className="flex flex-col overflow-hidden flex-1">
          <div className="overflow-y-auto flex-1 px-8 py-6 space-y-5">

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest block mb-2">{$ui("Benefit Plan")}<span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <i className="ri-heart-pulse-line absolute left-4 top-1/2 -translate-y-1/2 text-primary text-base pointer-events-none" />
                <select
                  required
                  value={enrollForm.plan_id}
                  onChange={(e) => setEnrollForm({ ...enrollForm, plan_id: e.target.value })}
                  className="w-full pl-10 pr-10 py-3 bg-muted border-2 border-border rounded-2xl text-sm font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary cursor-pointer transition-all appearance-none"
                >
                  <option value="">{$ui("Choose a benefit plan…")}</option>
                  {activePlans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.provider} — ${Number(p.coverage_amount).toLocaleString()}
                    </option>
                  ))}
                </select>
                <i className="ri-arrow-down-s-line absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none text-lg" />
              </div>

              {selectedPlan && (
                <div className="mt-2.5 flex items-center gap-3 px-4 py-3 rounded-2xl bg-primary/5 border border-primary/15">
                  <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <i className="ri-shield-check-line text-primary text-sm" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-foreground truncate">{selectedPlan.name}</p>
                    <p className="text-[11px] text-muted-foreground">{selectedPlan.provider} · ${$ui(Number(selectedPlan.employee_contribution).toFixed(0))}{$ui("/mo employee cost")}</p>
                  </div>
                  <span className="text-[11px] font-bold text-green-600 bg-green-100 px-2 py-0.5 rounded-full">{$ui("Active")}</span>
                </div>
              )}
            </div>

            {/* Employee Picker — Inline */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">{$ui("Select Employees")}<span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setEnrollEmployeeIds(allSelected ? [] : employees.map((e) => e.id))}
                    className="text-xs font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
                  >
                    <i className={allSelected ? "ri-checkbox-indeterminate-line" : "ri-checkbox-multiple-line"} />
                    {allSelected ? $ui("Deselect All") : $ui("Select All")}
                  </button>
                  {enrollEmployeeIds.length > 0 && (
                    <button type="button" onClick={() => setEnrollEmployeeIds([])}
                      className="text-xs font-bold text-rose-400 hover:underline cursor-pointer">{$ui("Clear")}</button>
                  )}
                </div>
              </div>

              <div className="relative mb-2.5">
                <i className="ri-search-line absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground text-sm" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={$ui("Search by name, role, or department…")}
                  className="w-full pl-9 pr-4 py-2.5 bg-muted border border-border rounded-xl text-sm focus:outline-none focus:border-primary focus:bg-white transition-all"
                />
              </div>

              {/* Inline employee list (no dropdown) */}
              <div className="border border-border rounded-2xl overflow-hidden">
                {filtered.length === 0 ? (
                  <div className="py-10 text-center text-muted-foreground text-sm">{$ui("No staff found")}</div>
                ) : (
                  <div className="divide-y divide-border max-h-52 overflow-y-auto">
                    {filtered.map((emp) => {
                      const sel = enrollEmployeeIds.includes(emp.id);
                      return (
                        <div
                          key={emp.id}
                          onClick={() => toggle(emp.id)}
                          className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors select-none ${
                            sel ? "bg-primary/5" : "hover:bg-accent"
                          }`}
                        >
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs flex-shrink-0 overflow-hidden"
                            style={{ background: sel ? "#253C7D" : "#e5e7eb", color: sel ? "#fff" : "#374151" }}
                          >
                            {emp.avatar_url
                              ? <img src={emp.avatar_url} alt="" className="w-full h-full object-cover" />
                              : <span>{initials(emp.first_name, emp.last_name)}</span>}
                          </div>

                          {/* Name + role */}
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm font-bold truncate ${sel ? "text-primary" : "text-foreground"}`}>
                              {emp.last_name} {emp.first_name}
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {[formatEmployeePosition((emp as any).position || emp.role, (emp as any).employee_level), emp.department].filter(Boolean).join(" · ") || "—"}
                            </p>
                          </div>

                          <div className={`w-5 h-5 rounded-md flex items-center justify-center border-2 flex-shrink-0 transition-all ${
                            sel ? "bg-primary border-primary" : "border-input bg-white"
                          }`}>
                            {sel && <i className="ri-check-line text-white text-xs" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1.5 px-1">
                {filtered.length}{" "}{$ui("of")}{" "}{employees.length}{$ui("staff shown")}{enrollEmployeeIds.length > 0 && $ui("· {{value0}} selected", { value0: (enrollEmployeeIds.length) })}
              </p>
            </div>
          </div>

          {/* ── Footer ── */}
          <div className="flex items-center justify-between px-8 py-4 border-t border-border bg-muted rounded-b-3xl flex-shrink-0">
            <p className="text-xs text-muted-foreground">
              {enrollEmployeeIds.length === 0
                ? $ui("Select a plan and staff to continue")
                : $ui("{{value0}} staff member{{value1}} will be enrolled", { value0: (enrollEmployeeIds.length), value1: (enrollEmployeeIds.length > 1 ? "s" : "") })}
            </p>
            <div className="flex items-center gap-3">
              <button type="button" onClick={onClose} disabled={saving}
                className="px-5 py-2.5 bg-white border border-border text-foreground text-sm font-semibold rounded-xl hover:bg-accent transition-colors cursor-pointer">{$ui("Cancel")}</button>
              <button
                type="submit"
                disabled={saving || !enrollForm.plan_id || enrollEmployeeIds.length === 0}
                className="flex items-center gap-2 px-6 py-2.5 text-white text-sm font-bold rounded-xl transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-lg"
                style={{ background: "linear-gradient(135deg,#253C7D,#3554a5)" }}
              >
                {saving ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />{$ui("Enrolling…")}</>
                ) : (
                  <>
                    <i className="ri-user-add-line" />
                    {enrollEmployeeIds.length > 0 ? $ui("Enroll {{value0}} Staff", { value0: (enrollEmployeeIds.length) }) : $ui("Enroll Staff")}
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
});
