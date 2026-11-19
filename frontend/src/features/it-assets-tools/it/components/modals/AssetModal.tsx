import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useState, useEffect, useCallback, memo } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/shared/components/ui/dialog";
import type { ITAsset, AssetFormState, Employee, Branch } from "../../types";
import { api } from "@/shared/lib/apiClient";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { toast } from "@/components/Toast";
import { AssetModalFormFields } from "./AssetModalFormFields";
import { AssetModalAttachmentSection } from "./AssetModalAttachmentSection";

import type { AssetCategoryCardConfig } from "../../constants";

interface AssetModalProps {
  categories: AssetCategoryCardConfig[];
  isOpen: boolean;
  onClose: () => void;
  editingAsset: ITAsset | null;
  assetForm: AssetFormState;
  setAssetForm: React.Dispatch<React.SetStateAction<AssetFormState>>;
  saving: boolean;
  employees: Employee[];
  branches: Branch[];
  activeBranchId?: string | null;
  activeBranchName?: string | null;
  onSubmit: (e: React.FormEvent) => void | Promise<void>;
  onRefreshSites?: () => void;
}

export const AssetModal = memo(function AssetModal({
  categories,
  isOpen,
  onClose,
  editingAsset,
  assetForm,
  setAssetForm,
  saving,
  employees,
  branches,
  activeBranchId,
  activeBranchName,
  onSubmit,
  onRefreshSites,
}: AssetModalProps) {
  const $ui = useAppUiText();
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [refreshingSites, setRefreshingSites] = useState(false);
  const [workSites, setWorkSites] = useState<Array<{ id: string; name: string; branch_id: string | null }>>([]);

  const fetchWorkSites = useCallback(async (branchId?: string | null) => {
    setRefreshingSites(true);
    try {
      const params = new URLSearchParams();
      if (branchId && branchId !== "all") params.set("branchId", branchId);
      const query = params.toString();
      const data = await api.get<Array<{ id: string; name: string; branch_id: string | null }>>(
        `/reference/work-locations${query ? `?${query}` : ""}`
      );
      setWorkSites(data);
    } catch (err) {
      console.error("Failed to load work sites:", err);
    } finally {
      setRefreshingSites(false);
    }
  }, []);

  // Initialize branch and fetch work sites when opening modal
  useEffect(() => {
    if (isOpen) {
      const initialBranchId =
        assetForm.branch_id ||
        activeBranchId ||
        (activeBranchName ? branches.find((b) => b.name === activeBranchName)?.id : branches[0]?.id) ||
        "";

      if (!assetForm.branch_id && initialBranchId) {
        const branchObj = branches.find((b) => b.id === initialBranchId);
        setAssetForm((prev) => ({
          ...prev,
          branch_id: initialBranchId,
          site: prev.site || branchObj?.name || "Main Office",
        }));
      }

      fetchWorkSites(initialBranchId);
    }
  }, [isOpen, activeBranchId, activeBranchName, branches, assetForm.branch_id, fetchWorkSites, setAssetForm]);

  // Handle Photo Upload directly to AWS S3
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingPhoto(true);
    try {
      const s3Item = await uploadFileToS3(file, "assets/inventory-photos");
      setAssetForm((prev) => ({
        ...prev,
        photo_url: s3Item.url,
        attachments: [
          ...(prev.attachments || []),
          {
            name: s3Item.name,
            url: s3Item.url,
            size: s3Item.size,
            type: s3Item.type,
            key: s3Item.key,
          },
        ],
      }));
      toast(appUiText("Photo Uploaded"), appUiText("Asset photo saved to AWS S3."), "success");
    } catch (err) {
      console.error("Asset photo upload failed:", err);
      toast(appUiText("Upload Failed"), err instanceof Error ? err.message : appUiText("Failed to upload photo to AWS S3"), "error");
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleRemovePhoto = () => {
    setAssetForm((prev) => ({
      ...prev,
      photo_url: null,
      attachments: [],
    }));
  };

  const handleRefreshSites = async () => {
    if (onRefreshSites) {
      setRefreshingSites(true);
      try {
        await onRefreshSites();
        toast(appUiText("Sites Refreshed"), appUiText("Work site list synchronized."), "info");
      } finally {
        setTimeout(() => setRefreshingSites(false), 500);
      }
    }
  };

  if (!isOpen) return null;

  const modalContent = (
    <Dialog open={isOpen} onOpenChange={open => { if (!open && !saving && !uploadingPhoto) onClose(); }}>
      <DialogContent data-asset-dialog="" aria-describedby={undefined}>
        <div className="asset-dialog-header">
          <DialogTitle className="asset-dialog-title">
            {editingAsset ? $ui("Edit Asset") : $ui("Create Asset Inventory")}
          </DialogTitle>
        </div>
        <form onSubmit={onSubmit} className="asset-dialog-form">
          <div className="asset-dialog-body">
            <AssetModalFormFields
              categories={categories}
              assetForm={assetForm}
              setAssetForm={setAssetForm}
              branches={branches}
              workSites={workSites}
              activeBranchName={activeBranchName}
              onRefreshSites={() => fetchWorkSites(assetForm.branch_id)}
              refreshingSites={refreshingSites}
            />

            <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
              <label htmlFor="asset-employee" className="text-xs font-medium sm:text-right pr-1">{$ui("Assigned To")}</label>
              <select
                id="asset-employee"
                aria-label={$ui("Assigned To")}
                value={assetForm.employee_id}
                disabled={!!editingAsset?.employee_id || (!!assetForm.branch_id && assetForm.branch_id !== activeBranchId) || (!!editingAsset && editingAsset.status !== "inventory")}
                onChange={event => setAssetForm(previous => ({ ...previous, employee_id: event.target.value, status: event.target.value ? "active" : "inventory" }))}
                className="w-full px-3 py-1.5 rounded border border-input text-xs bg-white"
              >
                <option value="">{$ui("Unassigned")}</option>
                {employees.map(employee => <option key={employee.id} value={employee.id}>{employee.last_name} {employee.first_name}</option>)}
                {editingAsset?.employee_id && !employees.some(employee => employee.id === editingAsset.employee_id) && (
                  <option value={editingAsset.employee_id}>{editingAsset.employees ? `${editingAsset.employees.last_name} ${editingAsset.employees.first_name}` : $ui("Assigned User")}</option>
                )}
              </select>
            </div>
            <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
              <label htmlFor="asset-status" className="text-xs font-medium sm:text-right pr-1">{$ui("Status")}</label>
              <select
                id="asset-status"
                aria-label={$ui("Status")}
                value={assetForm.status}
                disabled={!!assetForm.employee_id}
                onChange={event => setAssetForm(previous => ({ ...previous, status: event.target.value }))}
                className="w-full px-3 py-1.5 rounded border border-input text-xs bg-white"
              >
                {!!assetForm.employee_id && <option value="active">{$ui("Assigned")}</option>}
                <option value="inventory">{$ui("In Stock / Ready")}</option>
                <option value="maintenance">{$ui("Under Repair")}</option>
                <option value="retired">{$ui("Retired / Decommissioned")}</option>
              </select>
            </div>

            <AssetModalAttachmentSection
              photoUrl={assetForm.photo_url}
              attachmentName={assetForm.attachments?.[0]?.name}
              uploadingPhoto={uploadingPhoto}
              onPhotoSelect={handlePhotoSelect}
              onRemovePhoto={handleRemovePhoto}
            />

          </div>
          <div className="asset-dialog-footer">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded bg-primary hover:bg-primary/90 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-none disabled:opacity-50"
            >
              {saving ? (
                <i className="ri-loader-4-line text-xs animate-spin" />
              ) : (
                <i className="ri-checkbox-circle-fill text-xs" />
              )}
              <span>{$ui("Save")}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded border border-input bg-white hover:bg-accent text-foreground text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-none"
            >
              <i className="ri-close-fill text-xs text-foreground" />
              <span>{$ui("Cancel")}</span>
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );

  return modalContent;
});

