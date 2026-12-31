import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo, useState } from "react";
import { flushSync } from "react-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, LoaderCircle, X } from "lucide-react";
import type { AppRole, RoleFormState } from "../types";
import { ALL_MODULES, isDefaultCanonicalRole } from "../constants";
import { shouldShowRoleScope } from "../constants/roleScopeVisibility";
import { RoleScopeSection } from "./RoleScopeSection";
import { RoleModulesSection } from "./RoleModulesSection";
import { RoleGeneralDetailsTab } from "./RoleGeneralDetailsTab";

interface BranchOption {
  id: string;
  name: string;
  is_site?: boolean;
  branch_id?: string;
}

interface RoleFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingRole: AppRole | null;
  roleForm: RoleFormState;
  setRoleForm: React.Dispatch<React.SetStateAction<RoleFormState>>;
  savingRole: boolean;
  isSuperAdmin?: boolean;
  branches?: BranchOption[];
  userBranchId?: string | null;
  userBranchName?: string | null;
  onSaveRole: () => void;
}

const TABS = [
  { key: "general", label: "General details" },
  { key: "modules", label: "Module access" },
  { key: "approvals", label: "Approvals & overrides" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const buttonBase =
  "inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-5 text-[15px] font-semibold transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60";
const primaryButton = `${buttonBase} bg-primary text-primary-foreground hover:bg-primary/90`;
const secondaryButton = `${buttonBase} border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-slate-50 dark:border-border dark:bg-slate-800 dark:text-slate-100`;

export const RoleFormModal = memo(function RoleFormModal(props: RoleFormModalProps) {
  const { isOpen, onClose, savingRole } = props;

  const keepOpenWhileDropdownIsOpen = (event: Event) => {
    // Escape should close an open dropdown first, and must not abandon a save in progress.
    if (savingRole || document.querySelector("[data-role-dropdown-open]")) event.preventDefault();
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => { if (!open && !savingRole) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay data-role-overlay className="fixed inset-0 z-50 bg-slate-900/55" />
        <Dialog.Content
          aria-describedby={undefined}
          onEscapeKeyDown={keepOpenWhileDropdownIsOpen}
          onInteractOutside={(event) => {
            // Only the backdrop closes the popup; clicking a toast must not.
            const target = event.target as HTMLElement;
            if (savingRole || !target.hasAttribute("data-role-overlay")) event.preventDefault();
          }}
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[90dvh] w-full -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[20px] bg-white font-sans shadow-[0_24px_60px_-12px_rgba(15,23,42,0.28)] sm:w-[850px] sm:max-w-[95vw] dark:bg-slate-900"
        >
          <RoleFormContent {...props} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
});

/** Mounted only while the popup is open, so the selected tab and errors reset every time. */
function RoleFormContent({
  editingRole,
  roleForm,
  setRoleForm,
  savingRole,
  isSuperAdmin = true,
  branches = [],
  userBranchId,
  userBranchName,
  onSaveRole,
  onClose,
}: RoleFormModalProps) {
  const $ui = useAppUiText();
  const [activeTab, setActiveTab] = useState<TabKey>("general");
  const [titleRequired, setTitleRequired] = useState(false);

  const pureBranches = branches.filter((b) => !b.is_site);
  const selectedBUs = roleForm.branch_ids || (roleForm.branch_id ? [roleForm.branch_id] : []);
  const effectiveBranchId = !isSuperAdmin
    ? (userBranchId || "")
    : (selectedBUs.length === 1 ? selectedBUs[0] : "");
  const availableSites = branches.filter((b) => b.is_site && b.branch_id === effectiveBranchId);
  const [openedWithScope] = useState(() => selectedBUs.length > 0);
  const showScope = shouldShowRoleScope({ branches, roleName: roleForm.name, openedWithScope });

  const isDefaultRole = editingRole ? isDefaultCanonicalRole(editingRole) : false;
  const moduleCount = roleForm.is_admin ? ALL_MODULES.length : roleForm.allowed_modules.length;
  const tabIndex = TABS.findIndex((tab) => tab.key === activeTab);
  const previousTab = TABS[tabIndex - 1];
  const nextTab = TABS[tabIndex + 1];

  const handleTabKeyDown = (event: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key as "ArrowRight" | "ArrowLeft"];
    if (!step) return;
    event.preventDefault();
    const key = TABS[(tabIndex + step + TABS.length) % TABS.length].key;
    setActiveTab(key);
    document.getElementById(`role-tab-${key}`)?.focus();
  };

  const handleSubmit = () => {
    if (savingRole) return;
    if (!roleForm.name.trim()) {
      // The title field must be visible before it can take focus.
      flushSync(() => {
        setTitleRequired(true);
        setActiveTab("general");
      });
      document.getElementById("role-title")?.focus();
      return;
    }
    onSaveRole();
  };

  return (
    <>
      <div className="flex shrink-0 items-center justify-between gap-4 px-5 pb-4 pt-6 sm:px-10 sm:pt-8">
        <Dialog.Title className="text-[22px] font-bold text-[#0F172A] sm:text-[26px] dark:text-slate-100">
          {editingRole ? $ui("Edit Role Position") : $ui("Create Role Position")}
        </Dialog.Title>
        <Dialog.Close
          disabled={savingRole}
          aria-label={$ui("Close")}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-[#64748B] hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50 dark:hover:bg-slate-800"
        >
          <X className="h-5 w-5" />
        </Dialog.Close>
      </div>

      <div role="tablist" className="flex shrink-0 gap-2 overflow-x-auto px-5 pb-4 sm:px-10">
        {TABS.map((tab) => {
          const selected = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              id={`role-tab-${tab.key}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`role-panel-${tab.key}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveTab(tab.key)}
              onKeyDown={handleTabKeyDown}
              className={`shrink-0 cursor-pointer whitespace-nowrap rounded-[10px] px-4 py-2.5 text-[15px] transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
                selected
                  ? "bg-primary/10 font-semibold text-primary"
                  : "font-medium text-[#64748B] hover:bg-slate-100 hover:text-[#334155] dark:hover:bg-slate-800 dark:hover:text-slate-200"
              }`}
            >
              {$ui(tab.label)}
              {tab.key === "modules" && ` (${moduleCount})`}
            </button>
          );
        })}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-2 custom-scrollbar sm:px-10">
        {/* All panels stay mounted so choices such as the template survive tab changes. */}
        {TABS.map((tab) => (
          <div key={tab.key} id={`role-panel-${tab.key}`} role="tabpanel" aria-labelledby={`role-tab-${tab.key}`} hidden={tab.key !== activeTab}>
            {tab.key === "general" && (
              <RoleGeneralDetailsTab
                roleForm={roleForm}
                setRoleForm={setRoleForm}
                isDefaultRole={isDefaultRole}
                isNewRole={!editingRole}
                isSuperAdmin={isSuperAdmin}
                pureBranches={pureBranches}
                availableSites={availableSites}
                userBranchName={userBranchName}
                showScope={showScope}
                showTitleError={titleRequired && !roleForm.name.trim()}
              />
            )}
            {tab.key === "modules" && <RoleModulesSection roleForm={roleForm} setRoleForm={setRoleForm} />}
            {tab.key === "approvals" && <RoleScopeSection roleForm={roleForm} setRoleForm={setRoleForm} />}
          </div>
        ))}
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-[#E2E8F0] bg-white px-5 py-5 sm:px-10 dark:border-border dark:bg-slate-900">
        {/* Distinct keys stop one button turning into another under a double click. */}
        {previousTab ? (
          <button key="back" type="button" disabled={savingRole} onClick={() => setActiveTab(previousTab.key)} className={secondaryButton}>
            <ArrowLeft className="h-[18px] w-[18px]" />
            {$ui("Back")}
          </button>
        ) : (
          <button key="cancel" type="button" disabled={savingRole} onClick={onClose} className={secondaryButton}>
            {$ui("Cancel")}
          </button>
        )}
        {nextTab ? (
          <button key={`next-${nextTab.key}`} type="button" onClick={() => setActiveTab(nextTab.key)} className={primaryButton}>
            {$ui(`Next: ${nextTab.label}`)}
            <ArrowRight className="h-[18px] w-[18px]" />
          </button>
        ) : (
          <button key="submit" type="button" disabled={savingRole} onClick={handleSubmit} className={primaryButton}>
            {savingRole && <LoaderCircle className="h-[18px] w-[18px] animate-spin" />}
            {savingRole ? $ui("Saving...") : $ui(editingRole ? "Save changes" : "Create role")}
          </button>
        )}
      </div>
    </>
  );
}
