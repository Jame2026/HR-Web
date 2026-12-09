import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/shared/components/ui/dialog";
import type { SettingsTabType } from "./types";
import { AssetSelect } from "../shared/AssetSelect";
import { AssetActionLabel } from "../shared/AssetActionLabel";

interface InventorySettingsModalProps {
    isOpen: boolean;
    activeTab: SettingsTabType;
    formName: string;
    setFormName: (val: string) => void;
    formRemark: string;
    setFormRemark: (val: string) => void;
    /** Locations only: the business unit the location belongs to. */
    formBranchId?: string;
    setFormBranchId?: (val: string) => void;
    branchOptions?: Array<{ id: string; name: string }>;
    onSave: (e: React.FormEvent) => void;
    onClose: () => void;
    saving?: boolean;
}

export const InventorySettingsModal = memo(function InventorySettingsModal({
    isOpen,
    activeTab,
    formName,
    setFormName,
    formRemark,
    setFormRemark,
    formBranchId = '',
    setFormBranchId,
    branchOptions = [],
    onSave,
    onClose,
    saving = false,
}: InventorySettingsModalProps) {
    const $ui = useAppUiText();
    if (!isOpen || typeof document === "undefined") return null;

    const title = {
        locations: "Location",
        conditions: "Condition",
        purposes: "Use For",
        brands: "Brand",
        "status-types": "Change Status Type",
    }[activeTab];
    const nameLabel =
        activeTab === "locations" ? "Location Name" : activeTab === "conditions" ? "Condition Name" : "Name";

    return (
        <Dialog
            open={isOpen}
            onOpenChange={(open) => {
                if (!open && !saving) onClose();
            }}
        >
            <DialogContent data-asset-dialog="" aria-describedby={undefined}>
                <div className="asset-dialog-header">
                    <DialogTitle className="asset-dialog-title">{$ui(title)}</DialogTitle>
                </div>
                <form onSubmit={onSave} className="asset-dialog-form">
                    <div className="asset-dialog-body">
                        {/* Field: Name */}
                        <div className="asset-form-row grid grid-cols-1 gap-3 items-center">
                            <label
                                htmlFor="asset-setting-name"
                                className="text-xs font-medium text-foreground sm:text-right pr-1"
                            >
                                {$ui(nameLabel)} <span className="text-red-500">*</span>
                            </label>
                            <div className="min-w-0">
                                <input
                                    id="asset-setting-name"
                                    type="text"
                                    required
                                    disabled={saving}
                                    maxLength={activeTab === "locations" || activeTab === "conditions" ? 100 : 255}
                                    value={formName}
                                    onChange={(e) => setFormName(e.target.value)}
                                    placeholder={$ui(nameLabel)}
                                    className="w-full px-3 py-1.5 rounded-lg border border-input text-xs text-foreground placeholder-gray-400 focus:outline-none focus:border-primary bg-white transition-colors"
                                    autoFocus
                                />
                            </div>
                        </div>

                        {/* Field: Business Unit (locations only) */}
                        {activeTab === "locations" && setFormBranchId && (
                            <div className="asset-form-row grid grid-cols-1 gap-3 items-center">
                                <label htmlFor="asset-setting-branch" className="text-xs font-medium text-foreground sm:text-right pr-1">
                                    {$ui("Business Unit (BU)")} <span className="text-red-500">*</span>
                                </label>
                                <div className="min-w-0">
                                    <AssetSelect
                                        id="asset-setting-branch"
                                        required
                                        disabled={saving}
                                        value={formBranchId}
                                        onChange={(e) => setFormBranchId(e.target.value)}
                                    >
                                        <option value="">{$ui("Select business unit")}</option>
                                        {branchOptions.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                                    </AssetSelect>
                                </div>
                            </div>
                        )}

                        {/* Field: Remark */}
                        <div className="asset-form-row grid grid-cols-1 gap-3 items-start">
                            <label
                                htmlFor="asset-setting-remark"
                                className="text-xs font-medium text-foreground sm:text-right pr-1 pt-1.5"
                            >
                                {$ui("Remark")}
                            </label>
                            <div className="min-w-0">
                                <textarea
                                    id="asset-setting-remark"
                                    disabled={saving}
                                    maxLength={1000}
                                    rows={3}
                                    value={formRemark}
                                    onChange={(e) => setFormRemark(e.target.value)}
                                    placeholder={$ui("Remark")}
                                    className="w-full px-3 py-1.5 rounded-lg border border-input text-xs text-foreground placeholder-gray-400 focus:outline-none focus:border-primary bg-white resize-y transition-colors"
                                />
                            </div>
                        </div>
                    </div>
                    <div className="asset-dialog-footer">
                        <button
                            type="button"
                            disabled={saving}
                            onClick={onClose}
                            className="px-4 py-1.5 rounded-lg border border-input bg-white hover:bg-accent text-foreground text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-none"
                        >
                            <i className="ri-close-fill text-xs text-foreground" />
                            <span>{$ui("Cancel")}</span>
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            aria-busy={saving}
                            className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-none"
                        >
                            <AssetActionLabel loading={saving}>{$ui("Create")}</AssetActionLabel>
                        </button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
});
