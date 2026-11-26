import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useState, useEffect, memo } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/shared/components/ui/dialog";
import type { ITAsset, AssetFormState, Employee, Branch } from "../../types";
import { useAssetFormOptions } from "../../hooks/useAssetFormOptions";
import { useAssetTagPreview } from "../../hooks/useAssetTagPreview";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { toast } from "@/components/Toast";
import { AssetModalFormFields } from "./AssetModalFormFields";
import { AssetModalAttachmentSection } from "./AssetModalAttachmentSection";

import { STANDARD_ASSET_CATEGORIES, type AssetCategoryCardConfig } from "../../constants";
import { api } from "@/shared/lib/apiClient";
import { assetCategoryId } from "../categories/tab/assetCategoryMembership";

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
}: AssetModalProps) {
  const $ui = useAppUiText();
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [branchCategories, setBranchCategories] = useState<{ branchId: string; categories: AssetCategoryCardConfig[] } | null>(null);
  const [categoryError, setCategoryError] = useState(false);
  const [categoryReload, setCategoryReload] = useState(0);
  const selectedBranchId = assetForm.branch_id || activeBranchId ||
    (activeBranchName ? branches.find(branch => branch.name === activeBranchName)?.id : branches[0]?.id) || "";
  const { conditions, purposes, workSites, loading: loadingOptions, error: optionsError, refresh } = useAssetFormOptions(isOpen, selectedBranchId);
  const tagPreview = useAssetTagPreview(isOpen, selectedBranchId, assetForm.category, !!editingAsset);
  const foreignBranch = selectedBranchId !== activeBranchId;
  useEffect(() => {
    let cancelled = false;
    setCategoryError(false);
    if (!isOpen || !foreignBranch || !selectedBranchId) return;
    setBranchCategories(null);
    api.get<{ categories: AssetCategoryCardConfig[] | null }>(`/it/assets/categories?branchId=${encodeURIComponent(selectedBranchId)}`)
      .then(config => { if (!cancelled) setBranchCategories({ branchId: selectedBranchId, categories: config.categories ?? STANDARD_ASSET_CATEGORIES }); })
      .catch(() => { if (!cancelled) setCategoryError(true); });
    return () => { cancelled = true; };
  }, [isOpen, foreignBranch, selectedBranchId, categoryReload]);
  const currentCategories = foreignBranch ? branchCategories?.branchId === selectedBranchId ? branchCategories.categories : [] : categories;
  const loadingCategories = foreignBranch && branchCategories?.branchId !== selectedBranchId;

  useEffect(() => {
    if (!isOpen || loadingCategories || !assetForm.category) return;
    const category = currentCategories.find(item => item.id === assetCategoryId({ category: assetForm.category, type: assetForm.type }, currentCategories));
    if (category && assetForm.type !== category.subType) setAssetForm(previous => ({ ...previous, type: category.subType }));
  }, [isOpen, loadingCategories, currentCategories, assetForm.category, assetForm.type, setAssetForm]);

  useEffect(() => {
    if (isOpen && !assetForm.branch_id && selectedBranchId) {
      setAssetForm(previous => ({ ...previous, branch_id: selectedBranchId }));
    }
  }, [isOpen, assetForm.branch_id, selectedBranchId, setAssetForm]);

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

  if (!isOpen) return null;

  const modalContent = (
    <Dialog open={isOpen} onOpenChange={open => { if (!open && !saving && !uploadingPhoto) onClose(); }}>
      <DialogContent data-asset-dialog="" className="asset-inventory-dialog" aria-describedby={undefined}>
        <div className="asset-dialog-header">
          <DialogTitle className="asset-dialog-title">
            {editingAsset ? $ui("Edit Asset") : $ui("Create New Asset Record")}
          </DialogTitle>
        </div>
        <form onSubmit={onSubmit} className="asset-dialog-form">
          <div className="asset-dialog-body">
          <fieldset disabled={saving || uploadingPhoto} className="asset-inventory-fieldset">
            {(optionsError || categoryError || tagPreview.error) && (
              <p role="alert" className="mb-3 text-xs text-destructive">
                {$ui("Failed to load asset options. Refresh to try again.")}
                {" "}
                <button type="button" onClick={() => { void refresh(); tagPreview.refresh(); setCategoryReload(value => value + 1); }} className="underline">{$ui("Retry")}</button>
              </p>
            )}
            <AssetModalFormFields
              categories={currentCategories}
              assetForm={assetForm}
              setAssetForm={setAssetForm}
              branches={branches}
              conditions={conditions}
              purposes={purposes}
              existingPurpose={editingAsset?.branch_id === selectedBranchId ? editingAsset.use_for ?? undefined : undefined}
              existingCondition={editingAsset?.branch_id === selectedBranchId ? editingAsset.condition : undefined}
              existingSite={editingAsset?.branch_id === selectedBranchId ? editingAsset.site ?? undefined : undefined}
              workSites={workSites}
              activeBranchName={activeBranchName}
              onRefreshSites={() => void refresh()}
              refreshingSites={loadingOptions}
              branchLocked={!!editingAsset?.employee_id}
              editing={!!editingAsset}
              automaticTag={tagPreview.auto ? (editingAsset?.asset_tag || tagPreview.tag) : undefined}
            />

            <details className="asset-inventory-additional">
              <summary>{$ui("Additional Information")}</summary>
              <div className="asset-inventory-extra-fields">
                <div className="asset-form-row">
                  <label htmlFor="asset-purchase-date">{$ui("Purchase Date")}</label>
                  <input id="asset-purchase-date" type="date" value={assetForm.purchase_date} onChange={event => setAssetForm(previous => ({ ...previous, purchase_date: event.target.value }))} />
                </div>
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
            </details>

          </fieldset>
          </div>
          <div className="asset-dialog-footer">
            <button
              type="submit"
              disabled={saving || uploadingPhoto || loadingOptions || loadingCategories || categoryError || !!optionsError || tagPreview.loading || tagPreview.error || !selectedBranchId}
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
              disabled={saving || uploadingPhoto}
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

