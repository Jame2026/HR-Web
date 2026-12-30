import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { memo, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { BranchFormState } from "../types";
import { CompanyInfoSection } from "./profile/CompanyInfoSection";
import { PhysicalAddressSection } from "./profile/PhysicalAddressSection";
import { ContactAndTimezoneSection } from "./profile/ContactAndTimezoneSection";
import { LegalInfoSection } from "./profile/LegalInfoSection";
import { uploadFileToS3 } from "@/lib/s3-storage";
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
  const submittingRef = useRef(submitting);
  submittingRef.current = submitting;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useLayoutEffect(() => {
    if (!isOpen) return;
    const body = document.body;
    const previousOverflow = body.style.overflow;
    body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submittingRef.current) onCloseRef.current();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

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
    } catch (err) {
      toast(appUiText("Upload Failed"), err instanceof Error ? err.message : appUiText("Failed to upload logo"), "error");
    } finally {
      setUploadingLogo(false);
    }
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-x-0 bottom-0 top-[var(--app-topbar-height,0px)] z-30 md:left-[var(--sidebar-width,280px)] sidebar-aware-panel bg-white flex flex-col overflow-hidden"
    >
      <form onSubmit={onSubmit} className="w-full h-full flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4 border-b border-border shrink-0 bg-white">
          <div>
            <h2 className="text-[16px] sm:text-[18px] font-bold text-foreground">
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-input bg-muted hover:bg-slate-200 text-xs font-medium text-foreground transition-colors cursor-pointer shrink-0"
          >
            <i className="ri-arrow-left-s-line text-sm" />
            <span>{$ui("Back")}</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain bg-white px-4 sm:px-6 lg:px-8 py-6">
          <div className="w-full max-w-5xl mx-auto space-y-6">
            <CompanyInfoSection
              form={form}
              setForm={setForm}
              uploadingLogo={uploadingLogo}
              onUploadLogo={handleUploadLogo}
              branchId={editingBranchId || undefined}
              branchName={form.company_name || form.name}
            />
            {/* A new unit's location and geofence are set up as a Clock Location. */}
            {editingBranchId && <PhysicalAddressSection form={form} setForm={setForm} />}
            <ContactAndTimezoneSection form={form} setForm={setForm} />
            <LegalInfoSection form={form} setForm={setForm} />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 sm:gap-3 px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4 border-t border-border shrink-0 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="min-w-[120px] px-5 py-2 border border-border text-foreground text-[13px] font-medium rounded-lg hover:bg-accent transition-colors cursor-pointer"
          >{$ui("Cancel")}</button>
          <button
            type="submit"
            disabled={submitting}
            className="min-w-[140px] px-6 py-2 bg-[#0088cc] hover:bg-[#0077b3] text-white text-[13px] font-semibold rounded-lg transition-colors disabled:opacity-60 cursor-pointer shadow-2xs"
          >
            {submitting ? $ui("Saving...") : editingBranchId ? $ui("Save Changes") : $ui("Create BU")}
          </button>
        </div>
      </form>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : null;
});
