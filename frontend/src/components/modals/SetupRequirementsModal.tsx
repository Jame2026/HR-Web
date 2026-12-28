import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { ONBOARDING_DOCUMENT_TEMPLATES } from "@/lib/onboarding";
import { useSetupRequirements } from "./setup-requirements/useSetupRequirements";
import { SetupRequirementsStageSection } from "./setup-requirements/SetupRequirementsStageSection";

interface SetupRequirementsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onboardingRequestId: string;
  employeeName: string;
  onSaved?: () => void;
}

export function SetupRequirementsModal({
  isOpen,
  onClose,
  onboardingRequestId,
  employeeName,
  onSaved,
}: Readonly<SetupRequirementsModalProps>) {
  const $ui = useAppUiText();
  const {
    selectedItems,
    loading,
    saving,
    searchQuery,
    setSearchQuery,
    toggleItem,
    selectAll,
    clearAll,
    toggleStage,
    handleSave,
    totalPossible,
  } = useSetupRequirements(isOpen, onboardingRequestId, employeeName, onClose, onSaved);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl bg-card border border-border rounded-3xl shadow-2xl p-6 sm:p-7 max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-border">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-primary/10 text-primary text-sm flex items-center">
                <i className="ri-settings-4-line" />
              </span>
              <h3 className="text-base font-extrabold text-foreground">{$ui("Set Up Onboarding Requirements")}</h3>
            </div>
            <p className="text-xs text-muted-foreground mt-1">{$ui("Select which requirements are needed for")}<strong className="text-foreground">{employeeName}</strong>{$ui(". Only checked requirements will appear in the Onboarding journey & Action Checklist.")}</p>
          </div>
          <button
            type="button"
            aria-label={$ui("Close requirements setup")}
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent text-muted-foreground flex items-center justify-center transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Search & Bulk Selection Controls */}
        <div className="py-3 flex flex-wrap items-center justify-between gap-2 border-b border-border">
          <div className="relative flex-1 min-w-[200px]">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label={$ui("Filter requirements by name...")}
              placeholder={$ui("Filter requirements by name...")}
              className="w-full pl-8 pr-3 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:bg-card"
            />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[11px] font-bold text-muted-foreground bg-muted px-2 py-1 rounded-md">
              {selectedItems.size}{" "}{$ui("of")}{" "}{totalPossible}{$ui("selected")}</span>
            <button
              type="button"
              onClick={selectAll}
              className="px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
            >{$ui("Select All")}</button>
            <span className="text-gray-300">|</span>
            <button
              type="button"
              onClick={clearAll}
              className="px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
            >{$ui("Clear All")}</button>
          </div>
        </div>

        {/* Requirements Selection List */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 min-h-[250px]">
          {loading ? (
            <div className="py-12 text-center text-xs text-muted-foreground flex flex-col items-center justify-center gap-2">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <span>{$ui("Loading current employee requirements...")}</span>
            </div>
          ) : (
            Object.entries(ONBOARDING_DOCUMENT_TEMPLATES).map(([stageKey, templates]) => (
              <SetupRequirementsStageSection
                key={stageKey}
                stageKey={stageKey}
                templates={templates}
                searchQuery={searchQuery}
                selectedItems={selectedItems}
                onToggleStage={toggleStage}
                onToggleItem={toggleItem}
              />
            ))
          )}
        </div>

        {/* Modal Actions */}
        <div className="pt-4 border-t border-border flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            {selectedItems.size === 0 ? (
              <span className="text-amber-600 font-bold inline-flex items-center gap-1"><ExclamationTriangleIcon className="size-4 shrink-0" aria-hidden="true" />{$ui("No requirements selected")}</span>
            ) : (
              <span>{selectedItems.size}{" "}{$ui("requirements will be set for this employee")}</span>
            )}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              {saving && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              <span>{$ui("Save Requirements")}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
