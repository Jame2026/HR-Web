import { AssetActionLabel } from "../shared/AssetActionLabel";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, memo, useEffect } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/shared/components/ui/dialog";
import type { AssetCategoryCardConfig } from "../../constants";
import { type AssetCategoryType, type AssetCategoryFormData } from "./types";
import { CategoryFormBasicFields } from "./modal/CategoryFormBasicFields";
import { CategoryTrackingCheckboxes } from "./modal/CategoryTrackingCheckboxes";

export type { AssetCategoryFormData };

interface CreateAssetCategoryModalProps {
    categoryTypes: AssetCategoryType[];
    loadingTypes: boolean;
    typesError: boolean;
    onReloadTypes: () => Promise<void>;
    isOpen: boolean;
    onClose: () => void;
    onSave: (data: AssetCategoryFormData) => Promise<boolean>;
    initialData?: AssetCategoryCardConfig | null;
}

const DEFAULT_FORM_DATA: AssetCategoryFormData = {
    name: "",
    color: "#2563eb",
    type: "",
    manageQuantity: false,
    allowRequest: false,
    trackSerialNumber: true,
    trackWarranty: false,
    trackTagging: true,
    tag: "",
    imageUrl: null,
    attachments: [],
};

export const CreateAssetCategoryModal = memo(function CreateAssetCategoryModal({
    categoryTypes,
    loadingTypes,
    typesError,
    onReloadTypes,
    isOpen,
    onClose,
    onSave,
    initialData,
}: CreateAssetCategoryModalProps) {
    const $ui = useAppUiText();
    const [formData, setFormData] = useState<AssetCategoryFormData>(DEFAULT_FORM_DATA);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (initialData) {
            setFormData({
                name: initialData.name || "",
                color: initialData.color || "#2563eb",
                type: initialData.subType || "",
                manageQuantity: initialData.manageQuantity ?? !!initialData.trackingBadges?.includes("Manage Quantity"),
                allowRequest: initialData.allowRequest ?? !!initialData.trackingBadges?.includes("Allow Request"),
                trackSerialNumber:
                    initialData.trackSerialNumber ?? !!initialData.trackingBadges?.includes("Track Serial Number"),
                trackWarranty: initialData.trackWarranty ?? !!initialData.trackingBadges?.includes("Track Warranty"),
                trackTagging: initialData.trackTagging ?? !!initialData.trackingBadges?.includes("Track Tagging"),
                tag: initialData.tag || "",
                imageUrl: initialData.imageUrl || null,
                attachments: initialData.attachments || [],
            });
        } else {
            setFormData(DEFAULT_FORM_DATA);
        }
    }, [initialData, isOpen]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.name.trim() || !formData.type || loadingTypes || typesError || saving) return;
        setSaving(true);
        try {
            if (await onSave(formData)) onClose();
        } finally {
            setSaving(false);
        }
    };

    const modalContent = (
        <Dialog
            open={isOpen}
            onOpenChange={(open) => {
                if (!open && !saving) onClose();
            }}
        >
            <DialogContent data-asset-dialog="" aria-describedby={undefined}>
                <div className="asset-dialog-header">
                    <DialogTitle className="asset-dialog-title">
                        {initialData ? $ui("Edit Category") : $ui("Create Category")}
                    </DialogTitle>
                </div>
                <form id="asset-category-form" onSubmit={handleSubmit} className="asset-dialog-body space-y-3">
                    {typesError && (
                        <p role="alert" className="text-xs text-destructive">
                            {$ui("Failed to load category types.")}{" "}
                            <button type="button" onClick={() => void onReloadTypes()} className="underline">
                                {$ui("Retry")}
                            </button>
                        </p>
                    )}
                    <CategoryFormBasicFields
                        formData={formData}
                        categoryTypes={categoryTypes}
                        existingType={initialData?.subType}
                        loading={loadingTypes}
                        onChange={setFormData}
                    />
                    <CategoryTrackingCheckboxes formData={formData} onChange={setFormData} />
                </form>

                {/* Footer buttons */}
                <div className="asset-dialog-footer">
                    <button
                        type="button"
                        disabled={saving}
                        onClick={onClose}
                        className="px-4 py-1.5 rounded-lg border border-input bg-white hover:bg-accent text-foreground text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-none"
                    >
                        <i className="ri-close-fill text-xs text-foreground" />
                        <span>{$ui("Cancel")}</span>
                    </button>
                    <button
                        type="submit"
                        form="asset-category-form"
                        disabled={saving || !formData.name.trim() || !formData.type || loadingTypes || typesError}
                        className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary/90 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-none"
                    >
                        <AssetActionLabel loading={saving}>{$ui(initialData ? "Save" : "Create")}</AssetActionLabel>
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    );

    return modalContent;
});
