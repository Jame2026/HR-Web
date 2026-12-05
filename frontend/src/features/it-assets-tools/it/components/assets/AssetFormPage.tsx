import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useState, useEffect, useMemo, useRef, memo } from "react";
import type { ITAsset, AssetFormState, Branch, Employee } from "../../types";
import { useAssetFormOptions } from "../../hooks/useAssetFormOptions";
import { useAssetTagPreview } from "../../hooks/useAssetTagPreview";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { toast } from "@/components/Toast";
import { AssetModalFormFields } from "../modals/AssetModalFormFields";
import { AssetDocumentSubsection } from "../modals/AssetModalAttachmentSection";
import { STANDARD_ASSET_CATEGORIES, type AssetCategoryCardConfig } from "../../constants";
import { api } from "@/shared/lib/apiClient";
import { AssetPhotoCard } from "./AssetPhotoCard";
import { assetCategoryId } from "../categories/tab/assetCategoryMembership";
import { updateWarrantyDates, warrantyToday } from "../../warrantyDates";

interface AssetFormPageProps {
    categories: AssetCategoryCardConfig[];
    onClose: () => void;
    editingAsset: ITAsset | null;
    assetForm: AssetFormState;
    setAssetForm: React.Dispatch<React.SetStateAction<AssetFormState>>;
    saving: boolean;
    branches: Branch[];
    employees: Employee[];
    activeBranchId?: string | null;
    activeBranchName?: string | null;
    onSubmit: (e: React.FormEvent) => void | Promise<void>;
}

/** Dedicated create/edit page for IT inventory assets. */
export const AssetFormPage = memo(function AssetFormPage({
    categories, onClose, editingAsset, assetForm, setAssetForm, saving, branches, employees, activeBranchId, activeBranchName, onSubmit,
}: AssetFormPageProps) {
    const $ui = useAppUiText();
    const headingRef = useRef<HTMLHeadingElement>(null);
    const [uploadingPhoto, setUploadingPhoto] = useState(false);
    const [uploadingDocument, setUploadingDocument] = useState(false);
    const [branchCategories, setBranchCategories] = useState<{ branchId: string; categories: AssetCategoryCardConfig[] } | null>(null);
    const [categoryError, setCategoryError] = useState(false);
    const [categoryReload, setCategoryReload] = useState(0);
    const selectedBranchId =
        assetForm.branch_id || activeBranchId ||
        (activeBranchName ? branches.find((branch) => branch.name === activeBranchName)?.id : branches[0]?.id) || "";
    const { conditions, purposes, brands, statuses, workSites, loading: loadingOptions, error: optionsError, refresh } =
        useAssetFormOptions(true, selectedBranchId, true);
    const foreignBranch = selectedBranchId !== activeBranchId;
    const tagPreview = useAssetTagPreview(!editingAsset && !!assetForm.category, selectedBranchId, assetForm.category, !!editingAsset);

    const title = editingAsset ? $ui("Edit Asset") : $ui("Register Asset");
    useEffect(() => { headingRef.current?.focus(); }, [title, editingAsset?.id]);

    useEffect(() => {
        let cancelled = false;
        setCategoryError(false);
        if (!foreignBranch || !selectedBranchId) return;
        setBranchCategories(null);
        api.get<{ categories: AssetCategoryCardConfig[] | null }>(`/it/assets/categories?branchId=${encodeURIComponent(selectedBranchId)}`)
            .then((config) => {
                if (!cancelled) setBranchCategories({ branchId: selectedBranchId, categories: config.categories ?? STANDARD_ASSET_CATEGORIES });
            })
            .catch(() => { if (!cancelled) setCategoryError(true); });
        return () => { cancelled = true; };
    }, [foreignBranch, selectedBranchId, categoryReload]);

    const currentCategories = useMemo(
        () => (foreignBranch ? (branchCategories?.branchId === selectedBranchId ? branchCategories.categories : []) : categories),
        [foreignBranch, branchCategories, selectedBranchId, categories],
    );
    const loadingCategories = foreignBranch && branchCategories?.branchId !== selectedBranchId;

    useEffect(() => {
        if (loadingCategories || !assetForm.category) return;
        const category = currentCategories.find(
            (item) => item.id === assetCategoryId({ category: assetForm.category, type: assetForm.type }, currentCategories),
        );
        if (category && assetForm.type !== category.subType) setAssetForm((previous) => ({ ...previous, type: category.subType }));
    }, [loadingCategories, currentCategories, assetForm.category, assetForm.type, setAssetForm]);

    useEffect(() => {
        if (!assetForm.branch_id && selectedBranchId) setAssetForm((previous) => ({ ...previous, branch_id: selectedBranchId }));
    }, [assetForm.branch_id, selectedBranchId, setAssetForm]);

    // New assets start with a 12-month warranty from today (To = today + 12 months - 1 day); once, so it can still be cleared.
    const warrantyDefaulted = useRef(false);
    useEffect(() => {
        if (editingAsset || warrantyDefaulted.current) return;
        warrantyDefaulted.current = true;
        setAssetForm((previous) =>
            previous.warranty_from || previous.warranty_to || previous.warranty_months !== ''
                ? previous
                : updateWarrantyDates({ ...previous, warranty_from: warrantyToday() }, 'warranty_months', '12'),
        );
    }, [editingAsset, setAssetForm]);

    const uploadPhoto = async (file: File) => {
        setUploadingPhoto(true);
        try {
            const s3Item = await uploadFileToS3(file, "assets/inventory-photos", undefined, { objectBaseName: assetForm.branch_model });
            setAssetForm((prev) => ({
                ...prev,
                photo_url: s3Item.url,
                attachments: [...(prev.attachments || []).filter((attachment) => attachment.url !== prev.photo_url), s3Item],
            }));
            toast(appUiText("Photo Uploaded"), appUiText("Asset photo saved to AWS S3."), "success");
        } catch (err) {
            console.error("Asset photo upload failed:", err);
            toast(appUiText("Upload Failed"), err instanceof Error ? err.message : appUiText("Failed to upload photo to AWS S3"), "error");
        } finally {
            setUploadingPhoto(false);
        }
    };

    const uploadDocuments = async (files: File[]) => {
        setUploadingDocument(true);
        const uploaded: NonNullable<AssetFormState["attachments"]> = [];
        const failed: string[] = [];
        try {
            for (const file of files) {
                try {
                    uploaded.push(await uploadFileToS3(file, "assets/inventory-documents", undefined, {
                        objectBaseName: assetForm.branch_model,
                    }));
                } catch {
                    failed.push(file.name);
                }
            }
            if (uploaded.length) {
                setAssetForm((prev) => ({ ...prev, attachments: [...(prev.attachments || []), ...uploaded] }));
                if (!failed.length) toast(appUiText("Uploaded"), appUiText("Attachments"), "success");
            }
            if (failed.length) toast(appUiText("Failed to upload document"), failed.join(", "), "error");
        } finally {
            setUploadingDocument(false);
        }
    };

    const handleRemovePhoto = () => setAssetForm((prev) => ({
        ...prev,
        photo_url: null,
        attachments: prev.attachments?.filter((attachment) => attachment.url !== prev.photo_url),
    }));
    const handleRemoveDocument = (url: string) => setAssetForm((prev) => ({
        ...prev,
        attachments: prev.attachments?.filter((attachment) => attachment.url !== url),
    }));
    const scopedMatch = editingAsset?.branch_id === selectedBranchId;
    const submitDisabled = saving || uploadingPhoto || uploadingDocument || loadingOptions || loadingCategories || categoryError || !!optionsError || !selectedBranchId;

    return (
        <section className="asset-inventory-page min-w-0 bg-background">
            <header className="asset-editor-header flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3.5 sm:px-8">
                <h1 ref={headingRef} tabIndex={-1} className="text-base font-normal tracking-tight text-foreground focus:outline-none sm:text-lg">
                    {title}
                </h1>
                <button
                    type="button"
                    disabled={saving || uploadingPhoto || uploadingDocument}
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-muted px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
                >
                    <i className="ri-arrow-left-line" aria-hidden="true" />
                    {$ui("Back")}
                </button>
            </header>

            <form
                onSubmit={onSubmit}
                aria-busy={saving || uploadingPhoto || uploadingDocument}
                className="px-4 py-5 sm:p-8"
            >
                <fieldset disabled={saving || uploadingPhoto || uploadingDocument} className="asset-editor-layout">
                    <div className="asset-editor-attachments">
                        <AssetPhotoCard
                            photoUrl={assetForm.photo_url}
                            uploading={uploadingPhoto}
                            onUpload={uploadPhoto}
                            onRemove={handleRemovePhoto}
                        />
                    </div>

                    <div className="min-w-0 space-y-4">
                        <nav aria-label={title} className="flex flex-wrap items-center gap-x-6 border-b border-border text-xs font-medium">
                            <a href="#asset-identification-heading" className="asset-editor-section-link">
                                {$ui("Asset Identification")}
                            </a>
                        </nav>
                        {(optionsError || categoryError) && (
                            <p role="alert" className="text-xs text-destructive">
                                {$ui("Failed to load asset options. Refresh to try again.")}{" "}
                                <button type="button" onClick={() => { void refresh(); setCategoryReload((v) => v + 1); }} className="underline">
                                    {$ui("Retry")}
                                </button>
                            </p>
                        )}
                        <AssetModalFormFields
                            categories={currentCategories}
                            assetForm={assetForm}
                            setAssetForm={setAssetForm}
                            branches={branches}
                            conditions={conditions}
                            purposes={purposes}
                            brands={brands}
                            statuses={statuses}
                            employees={employees}
                            existingPurpose={scopedMatch ? (editingAsset?.use_for ?? undefined) : undefined}
                            existingCondition={scopedMatch ? editingAsset?.condition : undefined}
                            existingSite={scopedMatch ? (editingAsset?.site ?? undefined) : undefined}
                            workSites={workSites}
                            activeBranchName={activeBranchName}
                            onRefreshSites={() => void refresh()}
                            refreshingSites={loadingOptions}
                            branchLocked={!!editingAsset?.employee_id}
                            editing={!!editingAsset}
                            tagPreview={tagPreview}
                        />
                        <div className="max-w-[620px]">
                            <AssetDocumentSubsection
                                documents={(assetForm.attachments || []).filter((attachment) => attachment.url !== assetForm.photo_url)}
                                uploading={uploadingDocument}
                                onSelect={uploadDocuments}
                                onRemove={handleRemoveDocument}
                            />
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4 pr-20 sm:pr-24">
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={saving || uploadingPhoto || uploadingDocument}
                                className="inline-flex min-h-12 min-w-32 items-center justify-center gap-2 rounded-lg border border-input bg-white px-6 py-3 text-base font-medium text-foreground hover:bg-accent disabled:opacity-50"
                            >
                                {$ui("Cancel")}
                            </button>
                            <button
                                type="submit"
                                disabled={submitDisabled}
                                className="inline-flex min-h-12 min-w-32 items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-base font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                            >
                                {saving && <i className="ri-loader-4-line animate-spin" aria-hidden="true" />}
                                <span>{$ui("Save")}</span>
                            </button>
                        </div>
                    </div>
                </fieldset>
            </form>
        </section>
    );
});
