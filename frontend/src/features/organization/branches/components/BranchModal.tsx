import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { memo, useState } from "react";
import type { BranchFormState } from "../types";
import { CompanyInfoSection } from "./profile/CompanyInfoSection";
import { PhysicalAddressSection } from "./profile/PhysicalAddressSection";
import { ContactAndTimezoneSection } from "./profile/ContactAndTimezoneSection";
import { LegalInfoSection } from "./profile/LegalInfoSection";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { optimizeLogoImage } from "@/features/system-admin-audit";
import { toast } from "@/components/Toast";

interface BranchModalProps {
  isOpen: boolean;
  initialTab?: string;
  editingBranchId: string | null;
  form: BranchFormState;
  setForm: React.Dispatch<React.SetStateAction<BranchFormState>>;
  addressLookup: string;
  setAddressLookup: (addr: string) => void;
  addressInputRef: React.RefObject<HTMLInputElement | null>;
  locating: boolean;
  geocoding: boolean;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onUseCurrentLocation: () => void;
  onGeocodeAddress: () => void;
}

export const BranchModal = memo(function BranchModal({
  isOpen,
  editingBranchId,
  form,
  setForm,
  addressLookup,
  setAddressLookup,
  addressInputRef,
  locating,
  geocoding,
  submitting,
  onClose,
  onSubmit,
  onUseCurrentLocation,
  onGeocodeAddress,
}: BranchModalProps) {
  const $ui = useAppUiText();
  const [uploadingLogo, setUploadingLogo] = useState(false);

  if (!isOpen) return null;

  const handleUploadLogo = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast(appUiText("Invalid File"), appUiText("Please select an image file."), "error");
      return;
    }
    setUploadingLogo(true);
    try {
      const s3Item = await uploadFileToS3(file, { purpose: "logo", ownerId: editingBranchId });
      setForm((prev) => ({ ...prev, logo_url: s3Item.url }));
      toast(appUiText("Logo Uploaded"), appUiText("Logo saved securely to AWS S3."), "success");
    } catch {
      try {
        const optimized = await optimizeLogoImage(file, 600);
        setForm((prev) => ({ ...prev, logo_url: optimized }));
        toast(appUiText("Logo Uploaded"), appUiText("Logo saved to company profile."), "success");
      } catch (err) {
        toast(appUiText("Upload Failed"), err instanceof Error ? err.message : appUiText("Failed to upload logo"), "error");
      }
    } finally {
      setUploadingLogo(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      <form
        onSubmit={onSubmit}
        className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-3xl my-0 sm:my-0 max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100vh-4rem)] flex flex-col shadow-2xl border border-border"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-border shrink-0">
          <div>
            <h2 className="text-[15px] sm:text-[17px] font-bold text-foreground">
              {editingBranchId ? $ui("Edit Business Unit & Company Profile") : $ui("Add New Business Unit (BU)")}
            </h2>
            <p className="text-[11px] sm:text-[12px] text-muted-foreground mt-0.5">
              {editingBranchId
                ? $ui("Update official company info, addresses, and operational settings")
                : $ui("Create a new Business Unit location and company profile")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-accent transition-colors cursor-pointer shrink-0"
          >
            <i className="ri-close-line text-muted-foreground" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 space-y-6 overflow-y-auto flex-1">
          <CompanyInfoSection
            form={form}
            setForm={setForm}
            uploadingLogo={uploadingLogo}
            onUploadLogo={handleUploadLogo}
            branchId={editingBranchId || undefined}
            branchName={form.company_name || form.name}
          />
          <PhysicalAddressSection form={form} setForm={setForm} />
          <ContactAndTimezoneSection form={form} setForm={setForm} />
          <LegalInfoSection form={form} setForm={setForm} />
        </div>

        {/* Footer */}
        <div className="flex gap-2 sm:gap-3 p-4 sm:p-5 border-t border-border shrink-0 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 border border-border text-foreground text-[13px] font-medium rounded-lg hover:bg-accent transition-colors cursor-pointer"
          >{$ui("Cancel")}</button>
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 py-2 bg-[#0088cc] hover:bg-[#0077b3] text-white text-[13px] font-semibold rounded-lg transition-colors disabled:opacity-60 cursor-pointer shadow-2xs"
          >
            {submitting ? $ui("Saving...") : editingBranchId ? $ui("Save Changes") : $ui("Create BU")}
          </button>
        </div>
      </form>
    </div>
  );
});
