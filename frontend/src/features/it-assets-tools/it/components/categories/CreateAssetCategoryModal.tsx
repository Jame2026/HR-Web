import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, memo, useEffect } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/shared/components/ui/dialog";
import type { AssetCategoryCardConfig } from "../../constants";
import { CATEGORY_TYPES, type AssetCategoryFormData } from "./types";
import { CategoryFormBasicFields } from "./modal/CategoryFormBasicFields";
import { CategoryTrackingCheckboxes } from "./modal/CategoryTrackingCheckboxes";
import { CategoryPhotoAttachmentSection } from "./modal/CategoryPhotoAttachmentSection";

export type { AssetCategoryFormData };

interface CreateAssetCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: AssetCategoryFormData) => Promise<boolean>;
  initialData?: AssetCategoryCardConfig | null;
}

const DEFAULT_FORM_DATA: AssetCategoryFormData = {
  name: "",
  type: "Electronic Hardware",
  manageQuantity: false,
  allowRequest: false,
  trackSerialNumber: true,
  trackWarranty: false,
  trackTagging: true,
  tag: "",
  serialNumber: "",
  sellerName: "",
  invoiceRef: "",
  imageUrl: null,
  attachments: [],
};

export const CreateAssetCategoryModal = memo(function CreateAssetCategoryModal({
  isOpen,
  onClose,
  onSave,
  initialData,
}: CreateAssetCategoryModalProps) {
  const $ui = useAppUiText();
  const [formData, setFormData] = useState<AssetCategoryFormData>(DEFAULT_FORM_DATA);
  const [saving, setSaving] = useState(false);
  const [customType, setCustomType] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingDocs, setUploadingDocs] = useState(false);

  useEffect(() => {
    if (initialData) {
      const isPredefined = CATEGORY_TYPES.includes(initialData.subType || "") && initialData.subType !== "Other";
      setFormData({
        name: initialData.name || "",
        type: isPredefined ? (initialData.subType || "Electronic Hardware") : "Other",
        manageQuantity: !!initialData.manageQuantity,
        allowRequest: !!initialData.allowRequest,
        trackSerialNumber: initialData.trackingBadges?.includes("Track Serial Number") || initialData.trackSerialNumber !== false,
        trackWarranty: initialData.trackingBadges?.includes("Track Warranty") || !!initialData.trackWarranty,
        trackTagging: initialData.trackingBadges?.includes("Track Tagging") || initialData.trackTagging !== false,
        tag: initialData.tag || "",
        serialNumber: initialData.serialNumber || "",
        sellerName: initialData.sellerName || "",
        invoiceRef: initialData.invoiceRef || "",
        imageUrl: initialData.imageUrl || null,
        attachments: initialData.attachments || [],
      });
      setCustomType(isPredefined ? "" : (initialData.subType === "Other" ? "" : (initialData.subType || "")));
    } else {
      setFormData(DEFAULT_FORM_DATA);
      setCustomType("");
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || saving) return;
    const finalType = formData.type === "Other" ? (customType.trim() || "Other") : formData.type;
    setSaving(true);
    try {
      if (await onSave({ ...formData, type: finalType })) onClose();
    } finally { setSaving(false); }
  };

  const modalContent = (
    <Dialog open={isOpen} onOpenChange={open => { if (!open && !saving && !uploadingImage && !uploadingDocs) onClose(); }}>
      <DialogContent data-asset-dialog="" aria-describedby={undefined}>
        <div className="asset-dialog-header">
          <DialogTitle className="asset-dialog-title">
            {initialData ? $ui("Edit Category") : $ui("Create Category")}
          </DialogTitle>
        </div>
        <form id="asset-category-form" onSubmit={handleSubmit} className="asset-dialog-body space-y-3">
          <CategoryFormBasicFields
            formData={formData}
            customType={customType}
            setCustomType={setCustomType}
            onChange={setFormData}
          />
          <CategoryTrackingCheckboxes
            formData={formData}
            onChange={setFormData}
          />
          <CategoryPhotoAttachmentSection
            formData={formData}
            onChange={setFormData}
            uploadingImage={uploadingImage}
            setUploadingImage={setUploadingImage}
            uploadingDocs={uploadingDocs}
            setUploadingDocs={setUploadingDocs}
          />
        </form>

        {/* Footer buttons */}
        <div className="asset-dialog-footer">
          <button
            type="submit"
            form="asset-category-form"
            disabled={saving || !formData.name.trim() || uploadingImage || uploadingDocs}
            className="px-4 py-1.5 rounded bg-primary hover:bg-primary/90 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-none"
          >
            <i className="ri-checkbox-circle-fill text-xs" />
            <span>{$ui("Done")}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded border border-input bg-white hover:bg-accent text-foreground text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-none"
          >
            <i className="ri-close-fill text-xs text-foreground" />
            <span>{$ui("Cancel")}</span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );

  return modalContent;
});
