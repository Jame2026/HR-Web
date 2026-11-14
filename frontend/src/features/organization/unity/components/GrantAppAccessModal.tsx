import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { UnityApp, Employee } from "../types";
import { GrantAppEmployeeList } from "./GrantAppEmployeeList";

interface GrantAppAccessModalProps {
  open: boolean;
  app: UnityApp;
  availableEmployees: Employee[];
  selectedEmpIds: string[];
  setSelectedEmpIds: React.Dispatch<React.SetStateAction<string[]>>;
  selectedLevel: string;
  setSelectedLevel: (l: string) => void;
  saving: boolean;
  onGrant: () => void;
  onClose: () => void;
}

export const GrantAppAccessModal = memo(function GrantAppAccessModal({
  open,
  app,
  availableEmployees,
  selectedEmpIds,
  setSelectedEmpIds,
  selectedLevel,
  setSelectedLevel,
  saving,
  onGrant,
  onClose,
}: GrantAppAccessModalProps) {
  const $ui = useAppUiText();
  const [empSearch, setEmpSearch] = useState("");

  if (!open) return null;

  const filteredEmployees = availableEmployees.filter((e) => {
    if (!empSearch.trim()) return true;
    const q = empSearch.toLowerCase().trim();
    const name = `${e.last_name} ${e.first_name}`.toLowerCase();
    const role = (e.role || "").toLowerCase();
    const dept = (e.department || "").toLowerCase();
    return name.includes(q) || role.includes(q) || dept.includes(q);
  });

  const toggleEmployee = (id: string) => {
    setSelectedEmpIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAll = () => {
    setSelectedEmpIds(filteredEmployees.map((e) => e.id));
  };

  const clearAll = () => {
    setSelectedEmpIds([]);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs animate-in fade-in duration-100"
      onClick={() => !saving && onClose()}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div>
            <h3 className="text-base font-bold text-foreground">{$ui("Grant Application Access")}</h3>
            <p className="text-xs text-muted-foreground">{$ui("Provision access for:")}<span className="font-semibold text-foreground">{app.name}</span>
            </p>
          </div>
          <button
            onClick={() => !saving && onClose()}
            className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-foreground mb-1">{$ui("Access Level")}</label>
            <select
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl font-semibold text-foreground focus:outline-none cursor-pointer"
            >
              <option value="user">{$ui("User (Standard Access)")}</option>
              <option value="admin">{$ui("Admin (Full Control)")}</option>
              <option value="viewer">{$ui("Viewer (Read-Only)")}</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-foreground mb-1">{$ui("Select Employees (")}{selectedEmpIds.length}{$ui("chosen)")}</label>
            <div className="relative mb-2">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder={$ui("Search by name, department, or role...")}
                className="w-full pl-8 pr-3 py-1.5 bg-muted border border-border rounded-xl focus:outline-none focus:border-primary"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
              <span>{$ui("Available:")}{" "}{filteredEmployees.length}{" "}{$ui("staff")}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={selectAll}
                  className="text-primary font-semibold hover:underline cursor-pointer"
                >{$ui("Select All")}</button>
                <span>{$ui("&middot;")}</span>
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-muted-foreground hover:text-foreground cursor-pointer"
                >{$ui("Clear")}</button>
              </div>
            </div>
          </div>
        </div>

        <GrantAppEmployeeList
          filteredEmployees={filteredEmployees}
          selectedEmpIds={selectedEmpIds}
          toggleEmployee={toggleEmployee}
        />

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border text-xs">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-xl font-semibold text-foreground hover:bg-accent disabled:opacity-50 cursor-pointer"
          >{$ui("Cancel")}</button>
          <button
            type="button"
            onClick={onGrant}
            disabled={saving || selectedEmpIds.length === 0}
            className="px-5 py-2 rounded-xl font-semibold text-primary-foreground bg-primary hover:bg-[#1F336A] disabled:opacity-50 transition-all cursor-pointer flex items-center gap-1.5"
          >
            {saving && <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />}
            {selectedEmpIds.length > 1
              ? $ui("Grant Access ({{value0}})", { value0: (selectedEmpIds.length) })
              : $ui("Grant Access")}
          </button>
        </div>
      </div>
    </div>
  );
});
