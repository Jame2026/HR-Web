import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import { Building2, ChevronDown, MapPin, Search, X } from "lucide-react";
import type { RoleFormState } from "../types";
import { getShortBuName } from "../constants";
import { fieldClass, fieldIconClass, labelClass, linkButtonClass } from "./roleFormStyles";

interface BranchOption {
  id: string;
  name: string;
  is_site?: boolean;
  branch_id?: string;
}

interface Props {
  isSuperAdmin: boolean;
  pureBranches: BranchOption[];
  availableSites: BranchOption[];
  userBranchName?: string | null;
  roleForm: RoleFormState;
  setRoleForm: React.Dispatch<React.SetStateAction<RoleFormState>>;
}

export const RoleBuScopeSelector = memo(function RoleBuScopeSelector({
  isSuperAdmin,
  pureBranches,
  availableSites,
  userBranchName,
  roleForm,
  setRoleForm,
}: Props) {
  const $ui = useAppUiText();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedBranchIds = roleForm.branch_ids || (roleForm.branch_id ? roleForm.branch_id.split(",").filter(Boolean) : []);
  const isGlobal = selectedBranchIds.length === 0 && !roleForm.branch_id;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape, true);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape, true);
    };
  }, []);

  const handleToggleGlobal = () => {
    setRoleForm((prev) => ({
      ...prev,
      branch_id: null,
      branch_ids: [],
      work_location_id: null,
    }));
    setDropdownOpen(false);
  };

  const handleToggleBranch = (branchId: string) => {
    const current = new Set(selectedBranchIds);
    if (current.has(branchId)) {
      current.delete(branchId);
    } else {
      current.add(branchId);
    }
    const nextList = Array.from(current);
    setRoleForm((prev) => ({
      ...prev,
      branch_ids: nextList,
      branch_id: nextList.length === 1 ? nextList[0] : null,
      work_location_id: nextList.length === 1 ? prev.work_location_id : null,
    }));
  };

  const handleSelectAllBUs = () => {
    const allIds = pureBranches.map((b) => b.id);
    setRoleForm((prev) => ({
      ...prev,
      branch_ids: allIds,
      branch_id: null,
      work_location_id: null,
    }));
  };

  const filteredBranches = pureBranches.filter((b) =>
    b.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2" ref={containerRef}>
      {/* 1. Business Unit Assignment */}
      <div className="relative">
        <span id="role-bu-label" className={labelClass}>
          {$ui("Business unit")}
        </span>

        {!isSuperAdmin ? (
          <div className="relative">
            <Building2 className={fieldIconClass} />
            <div className={`${fieldClass} flex items-center bg-slate-50 pl-12`}>
              {userBranchName || $ui("Your Business Unit")}
            </div>
          </div>
        ) : (
          <div>
            {/* Scope Trigger Box */}
            <div
              role="button"
              tabIndex={0}
              aria-expanded={dropdownOpen}
              aria-labelledby="role-bu-label"
              onClick={() => setDropdownOpen((p) => !p)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
                e.preventDefault();
                setDropdownOpen((p) => !p);
              }}
              className={`${fieldClass} relative flex !h-auto min-h-11 cursor-pointer items-center justify-between gap-2 py-1.5 pl-12`}
            >
              <Building2 className={fieldIconClass} />
              <div className="flex flex-wrap items-center gap-1 min-w-0 max-h-16 overflow-y-auto">
                {isGlobal ? (
                  <span>{$ui("All business units")}</span>
                ) : (
                  selectedBranchIds.map((bId) => {
                    const bObj = pureBranches.find((b) => b.id === bId);
                    const shortName = getShortBuName(bObj?.name) || bId;
                    return (
                      <span
                        key={bId}
                        className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-[13px] font-medium text-primary"
                      >
                        <span className="truncate max-w-[120px]">{shortName}</span>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleToggleBranch(bId); }}
                          aria-label={`${$ui("Remove")} ${shortName}`}
                          className="hover:text-rose-600 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    );
                  })
                )}
              </div>
              <ChevronDown className={`h-[18px] w-[18px] shrink-0 text-[#64748B] transition-transform ${dropdownOpen ? "rotate-180" : ""}`} />
            </div>

            {/* Dropdown Menu */}
            {dropdownOpen && (
              <div data-role-dropdown-open className="absolute z-50 left-0 mt-1 w-full bg-white border border-border rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100 dark:bg-slate-800">
                {/* Search and Quick Action Header */}
                <div className="p-2 border-b border-border bg-muted space-y-1.5">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={$ui("Search business units...")}
                      aria-label={$ui("Search business units...")}
                      className="w-full pl-9 pr-2.5 py-2 bg-white border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary dark:bg-slate-900"
                    />
                  </div>
                  <div className="flex items-center justify-between px-0.5">
                    <button type="button" onClick={handleToggleGlobal} className={linkButtonClass}>{$ui("All business units")}</button>
                    <button type="button" onClick={handleSelectAllBUs} className={linkButtonClass}>{$ui("Select All")}</button>
                  </div>
                </div>

                {/* BU Checkboxes List */}
                <div className="max-h-48 overflow-y-auto py-1 divide-y divide-slate-50 dark:divide-slate-750">
                  {filteredBranches.map((b) => {
                    const isChecked = selectedBranchIds.includes(b.id);
                    return (
                      <label
                        key={b.id}
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-2.5 px-3 py-2 hover:bg-accent cursor-pointer text-sm select-none transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleBranch(b.id)}
                          className="h-4 w-4 cursor-pointer rounded accent-primary"
                        />
                        <span className={`truncate ${isChecked ? "font-semibold text-primary" : "text-foreground"}`}>
                          {b.name}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. BU Site (Sub-scope) */}
      <div>
        <label htmlFor="role-site" className={labelClass}>{$ui("Site")}</label>
        <div className="relative">
        <MapPin className={fieldIconClass} />
        <select
          id="role-site"
          value={roleForm.work_location_id || ""}
          onChange={(e) => setRoleForm((p) => ({ ...p, work_location_id: e.target.value || null }))}
          disabled={selectedBranchIds.length !== 1}
          className={`${fieldClass} cursor-pointer appearance-none pl-12 pr-10`}
        >
          <option value="">{$ui("All sites")}</option>
          {selectedBranchIds.length === 1 &&
            availableSites.map((s) => {
              const cleanId = s.id.replace("site:", "");
              return (
                <option key={cleanId} value={cleanId}>
                  {s.name}
                </option>
              );
            })}
        </select>
        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#64748B]" />
        </div>
      </div>
    </div>
  );
});
