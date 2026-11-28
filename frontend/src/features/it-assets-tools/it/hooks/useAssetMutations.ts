import { warrantyMonths, warrantyPayload } from "../warrantyDates";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback, useEffect, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { ITAsset, AssetFormState, AssetRecordInfo, AssetBatchAssignment, AssetBatchReturn } from "../types";
import { STANDARD_ASSET_CATEGORIES, INITIAL_ASSET_FORM, type AssetCategoryCardConfig } from "../constants";
import { categoryPolicy } from "../categoryPolicy";

interface UseAssetMutationsProps {
    categories: AssetCategoryCardConfig[];
    canManage: boolean;
    actorName: string;
    actorRole: string;
    targetBranch?: string | null;
    loadData: () => Promise<void>;
}

export function useAssetMutations({ canManage, categories, targetBranch, loadData }: UseAssetMutationsProps) {
    const [assetModal, setAssetModal] = useState(false);
    const [editingAsset, setEditingAsset] = useState<ITAsset | null>(null);
    const [savingAsset, setSavingAsset] = useState(false);
    const [assetForm, setAssetForm] = useState<AssetFormState>(INITIAL_ASSET_FORM);

    const mutationPending = useRef(false);
    useEffect(() => {
        setAssetModal(false);
        setEditingAsset(null);
        setAssetForm({ ...INITIAL_ASSET_FORM, branch_id: targetBranch || "" });
    }, [targetBranch]);

    const openCreateAsset = useCallback(
        (category = "") => {
            setEditingAsset(null);
            setAssetForm({
                ...INITIAL_ASSET_FORM,
                purchase_date: "",
                branch_id: targetBranch || "",
                category,
            });
            setAssetModal(true);
        },
        [targetBranch],
    );

    const handleAssignAsset = useCallback(
        async (asset: ITAsset, employeeId: string, record: AssetRecordInfo = {}) => {
            if (!canManage || mutationPending.current) return false;
            mutationPending.current = true;
            try {
                await api.post("/it/assets/assign", { asset_id: asset.id, employee_id: employeeId, ...record });
                toast(appUiText("Asset Assigned"), asset.name, "success");
                await loadData();
                return true;
            } catch (error) {
                toast(
                    appUiText("Error"),
                    error instanceof Error ? error.message : appUiText("Failed to update asset"),
                    "error",
                );
                return false;
            } finally {
                mutationPending.current = false;
            }
        },
        [canManage, loadData],
    );

    const handleAssetBatch = useCallback(
        async (mode: "assign" | "return", body: AssetBatchAssignment | AssetBatchReturn) => {
            if (!canManage || mutationPending.current) return false;
            mutationPending.current = true;
            try {
                await api.post(`/it/assets/${mode}-batch`, body);
                toast(
                    appUiText(mode === "assign" ? "Asset Assigned" : "Asset Returned"),
                    appUiText("Saved successfully."),
                    "success",
                );
                await loadData();
                return true;
            } catch (error) {
                toast(
                    appUiText("Error"),
                    error instanceof Error ? error.message : appUiText("Failed to update asset"),
                    "error",
                );
                return false;
            } finally {
                mutationPending.current = false;
            }
        },
        [canManage, loadData],
    );

    const handleReturnAsset = useCallback(
        async (asset: ITAsset, record: AssetRecordInfo = {}) => {
            if (!canManage || mutationPending.current) return false;
            mutationPending.current = true;
            try {
                await api.post(`/it/assets/${encodeURIComponent(asset.id)}/return`, {
                    expected_employee_id: asset.employee_id,
                    ...record,
                });
                toast(
                    appUiText("Asset Returned"),
                    appUiText("{{value0}} returned to stock.", { value0: asset.name }),
                    "success",
                );
                await loadData();
                return true;
            } catch (error) {
                toast(
                    appUiText("Error"),
                    error instanceof Error ? error.message : appUiText("Failed to update asset"),
                    "error",
                );
                return false;
            } finally {
                mutationPending.current = false;
            }
        },
        [canManage, loadData],
    );

    const handleCreateAsset = useCallback(
        async (e: React.FormEvent) => {
            e.preventDefault();
            if (!assetForm.name || !canManage || savingAsset) return;
            setSavingAsset(true);

            const resolvedBranch = assetForm.branch_id || targetBranch || null;
            const resolvedTag = assetForm.asset_tag?.trim() || null;
            const resolvedCategory = assetForm.category || assetForm.type || "Other";
            const resolvedType = assetForm.type || null;

            let error: any = null;
            let createdCount = 1;
            try {
                const scopedCategories =
                    resolvedBranch && resolvedBranch !== targetBranch
                        ? ((
                              await api.get<{ categories: AssetCategoryCardConfig[] | null }>(
                                  `/it/assets/categories?branchId=${encodeURIComponent(resolvedBranch)}`,
                              )
                          ).categories ?? STANDARD_ASSET_CATEGORIES)
                        : categories;
                const policy = categoryPolicy(scopedCategories, assetForm.category, assetForm.type);
                const created = await api.post<{ created_count?: number }>("/it/assets", {
                    name: assetForm.name,
                    ...(policy.tagging ? { asset_tag: Number(assetForm.quantity) > 1 ? null : resolvedTag } : {}),
                    quantity: Number(assetForm.quantity) || 1,
                    type: resolvedType,
                    use_for: assetForm.use_for.trim() || null,
                    brand: assetForm.brand || null,
                    branch_model: assetForm.branch_model.trim() || null,
                    specs: assetForm.specs.trim() || null,
                    lifecycle_years: assetForm.lifecycle_years === "" ? null : Number(assetForm.lifecycle_years),
                    vendor_supplier: assetForm.vendor_supplier.trim() || null,
                    ...(policy.warranty ? warrantyPayload(assetForm) : {}),
                    category: resolvedCategory,
                    purchase_date: assetForm.purchase_date || null,
                    description: assetForm.description || null,
                    condition: assetForm.condition || null,
                    price: Number(assetForm.price) || 0,
                    price_currency: assetForm.price_currency || "USD",
                    site: assetForm.site || null,
                    ...(policy.serial ? { serial_number: assetForm.serial_number || null } : {}),
                    branch_id: resolvedBranch,
                    employee_id: assetForm.employee_id || null,
                    status: assetForm.employee_id ? "active" : assetForm.status || "inventory",
                    photo_url: assetForm.photo_url || null,
                    attachments: assetForm.attachments || [],
                });
                createdCount = created.created_count || 1;
            } catch (requestError) {
                error = requestError;
            }

            setSavingAsset(false);
            if (error) {
                console.error("Failed to register asset:", error);
                toast(appUiText("Error"), error.message || appUiText("Failed to register asset"), "error");
                return;
            }

            setAssetModal(false);
            setAssetForm(INITIAL_ASSET_FORM);
            toast(
                appUiText("Asset Registered"),
                appUiText("Added {{count}} unit(s) of {{name}} to asset inventory.", {
                    count: createdCount,
                    name: assetForm.name,
                }),
                "success",
            );
            loadData();
        },
        [assetForm, canManage, savingAsset, targetBranch, loadData, categories],
    );

    const openEditAsset = useCallback(
        (asset: ITAsset) => {
            if (!canManage) return;
            setAssetForm({
                quantity: 1,
                use_for: asset.use_for || "",
                brand: asset.brand || "",
                branch_model: asset.branch_model || "",
                specs: asset.specs || "",
                lifecycle_years: asset.lifecycle_years ?? "",
                vendor_supplier: asset.vendor_supplier || "",
                warranty_years: asset.warranty_years ?? "",
                warranty_months: warrantyMonths(asset),
                warranty_from: asset.warranty_from?.slice(0, 10) || "",
                warranty_to: asset.warranty_to?.slice(0, 10) || "",
                name: asset.name,
                asset_tag: asset.asset_tag,
                type: asset.type,
                category: asset.category || asset.type || "Other",
                purchase_date: asset.purchase_date?.slice(0, 10) || "",
                description: asset.description || "",
                condition: asset.condition || "",
                price: asset.price ?? 0,
                price_currency: asset.price_currency || "USD",
                site: asset.site || "",
                serial_number: asset.serial_number || "",
                branch_id: asset.branch_id || targetBranch || "",
                employee_id: asset.employee_id || "",
                status: asset.status || "inventory",
                photo_url: asset.photo_url || null,
                attachments: asset.attachments || [],
            });
            setEditingAsset(asset);
            setAssetModal(true);
        },
        [canManage, targetBranch],
    );

    const handleSaveAssetEdit = useCallback(
        async (e: React.FormEvent) => {
            e.preventDefault();
            if (!editingAsset || !canManage || savingAsset) return;
            setSavingAsset(true);

            const resolvedBranch = assetForm.branch_id || targetBranch || null;
            const resolvedCategory = assetForm.category || assetForm.type || "Other";
            const resolvedType = assetForm.type || null;

            let error: any = null;
            try {
                const scopedCategories =
                    resolvedBranch && resolvedBranch !== targetBranch
                        ? ((
                              await api.get<{ categories: AssetCategoryCardConfig[] | null }>(
                                  `/it/assets/categories?branchId=${encodeURIComponent(resolvedBranch)}`,
                              )
                          ).categories ?? STANDARD_ASSET_CATEGORIES)
                        : categories;
                const policy = categoryPolicy(scopedCategories, assetForm.category, assetForm.type);
                await api.put(`/it/assets/${encodeURIComponent(editingAsset.id)}`, {
                    name: assetForm.name,
                    ...(policy.tagging ? { asset_tag: assetForm.asset_tag } : {}),
                    type: resolvedType,
                    use_for: assetForm.use_for.trim() || null,
                    brand: assetForm.brand || null,
                    branch_model: assetForm.branch_model.trim() || null,
                    specs: assetForm.specs.trim() || null,
                    lifecycle_years: assetForm.lifecycle_years === "" ? null : Number(assetForm.lifecycle_years),
                    vendor_supplier: assetForm.vendor_supplier.trim() || null,
                    ...(policy.warranty ? warrantyPayload(assetForm) : {}),
                    category: resolvedCategory,
                    description: assetForm.description || null,
                    condition: assetForm.condition || null,
                    price: Number(assetForm.price) || 0,
                    price_currency: assetForm.price_currency || "USD",
                    site: assetForm.site || null,
                    ...(policy.serial ? { serial_number: assetForm.serial_number || null } : {}),
                    ...(resolvedBranch !== editingAsset.branch_id ? { branch_id: resolvedBranch } : {}),
                    ...(assetForm.status !== editingAsset.status ? { status: assetForm.status } : {}),
                    photo_url: assetForm.photo_url || null,
                    attachments: assetForm.attachments || [],
                });
            } catch (requestError) {
                error = requestError;
            }

            setSavingAsset(false);
            if (error) {
                console.error("Failed to update asset:", error);
                toast(appUiText("Error"), error.message || appUiText("Failed to update asset"), "error");
                return;
            }

            setEditingAsset(null);
            setAssetModal(false);
            toast(appUiText("Asset Updated"), appUiText("Asset record details updated."), "success");
            loadData();
        },
        [editingAsset, canManage, savingAsset, assetForm, targetBranch, loadData, categories],
    );

    const handleDeleteAsset = useCallback(
        async (asset: ITAsset) => {
            if (!canManage || mutationPending.current) return false;
            mutationPending.current = true;
            try {
                await api.delete(`/it/assets/${encodeURIComponent(asset.id)}`);
                toast(appUiText("Asset Removed"), appUiText("Moved to Recycle Bin."), "success");
                await loadData();
                return true;
            } catch (error) {
                toast(
                    appUiText("Error"),
                    error instanceof Error ? error.message : appUiText("Failed to delete asset"),
                    "error",
                );
                return false;
            } finally {
                mutationPending.current = false;
            }
        },
        [canManage, loadData],
    );

    const handleChangeAssetRecord = useCallback(
        async (id: string, revision: string, values?: { date: string; remark: string }) => {
            if (!canManage || mutationPending.current) return false;
            mutationPending.current = true;
            try {
                const body = { expected_revision: revision, ...values };
                const url = `/it/assets/records/${encodeURIComponent(id)}`;
                if (values) await api.put(url, body);
                else await api.delete(url, { body: JSON.stringify(body) });
                await loadData();
                toast(
                    appUiText("Saved"),
                    appUiText(values ? "Record updated successfully." : "Record deleted successfully."),
                    "success",
                );
                return true;
            } catch (error) {
                toast(
                    appUiText("Error"),
                    error instanceof Error ? error.message : appUiText("Failed to update record"),
                    "error",
                );
                await loadData();
                return false;
            } finally {
                mutationPending.current = false;
            }
        },
        [canManage, loadData],
    );

    return {
        handleAssetBatch,
        handleChangeAssetRecord,
        openCreateAsset,
        handleReturnAsset,
        handleAssignAsset,
        assetModal,
        setAssetModal,
        editingAsset,
        setEditingAsset,
        savingAsset,
        assetForm,
        setAssetForm,
        handleCreateAsset,
        openEditAsset,
        handleSaveAssetEdit,
        handleDeleteAsset,
    };
}
