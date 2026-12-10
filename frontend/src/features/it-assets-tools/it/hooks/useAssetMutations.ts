import { assetToday } from "../assetDates";
import { warrantyMonths, warrantyPayload } from "../warrantyDates";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type {
    AssetRecordEdit,
    ITAsset,
    AssetFormState,
    AssetRecordInfo,
    AssetBatchAssignment,
    AssetBatchReturn,
} from "../types";
import { STANDARD_ASSET_CATEGORIES, INITIAL_ASSET_FORM, type AssetCategoryCardConfig } from "../constants";
import { categoryPolicy } from "../categoryPolicy";

interface UseAssetMutationsProps {
    assets?: ITAsset[];
    categories: AssetCategoryCardConfig[];
    canManage: boolean;
    actorName: string;
    actorRole: string;
    targetBranch?: string | null;
    loadData: () => Promise<void>;
}

function formFromAsset(asset: ITAsset, fallbackBranch?: string | null): AssetFormState {
    return {
        quantity: 1,
        use_for: asset.use_for || "",
        brand: asset.brand || "",
        branch_model: asset.branch_model?.trim() || asset.name,
        specs: asset.specs || "",
        lifecycle_years: asset.lifecycle_years ?? "",
        vendor_supplier: asset.vendor_supplier || "",
        vendor_phone: asset.vendor_phone || "",
        vendor_telegram: asset.vendor_telegram || "",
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
        condition_notes: asset.condition_notes || "",
        price: asset.price ?? 0,
        price_currency: asset.price_currency || "USD",
        site: asset.site || "",
        serial_number: asset.serial_number || "",
        imei: asset.imei || "",
        phone_number: asset.phone_number || "",
        branch_id: asset.branch_id || fallbackBranch || "",
        employee_id: asset.employee_id || "",
        status: asset.status || "inventory",
        asset_status_id: asset.asset_status_id || "",
        photo_url: asset.photo_url || null,
        attachments: asset.attachments || [],
    };
}

export function useAssetMutations({
    assets = [],
    canManage,
    categories,
    targetBranch,
    loadData,
}: UseAssetMutationsProps) {
    const [searchParams, setSearchParams] = useSearchParams();
    const formMode = searchParams.get("form");
    const formAssetId = searchParams.get("assetId");
    const [editingAsset, setEditingAsset] = useState<ITAsset | null>(null);
    const [savingAsset, setSavingAsset] = useState(false);
    const [assetForm, setAssetForm] = useState<AssetFormState>(() => ({ ...INITIAL_ASSET_FORM, purchase_date: assetToday() }));

    const mutationPending = useRef(false);
    const prevBranchRef = useRef(targetBranch);
    useEffect(() => {
        const previousBranch = prevBranchRef.current;
        prevBranchRef.current = targetBranch;
        if (!previousBranch || previousBranch === targetBranch) return;
        setEditingAsset(null);
        setAssetForm({ ...INITIAL_ASSET_FORM, purchase_date: assetToday(), branch_id: targetBranch || "" });
        setSearchParams((current) => {
            if (!current.has("form") && !current.has("assetId")) return current;
            const next = new URLSearchParams(current);
            next.delete("form");
            next.delete("assetId");
            return next;
        }, { replace: true });
    }, [targetBranch, setSearchParams]);

    const prevFormModeRef = useRef(formMode);
    useEffect(() => {
        const previousMode = prevFormModeRef.current;
        prevFormModeRef.current = formMode;
        if (formMode === "edit" && formAssetId) {
            const matched = assets.find((asset) => asset.id === formAssetId);
            if (matched && editingAsset?.id !== matched.id) {
                setEditingAsset(matched);
                setAssetForm(formFromAsset(matched, targetBranch));
            }
            return;
        }
        if (editingAsset) setEditingAsset(null);
        if (!formMode && previousMode) {
            setAssetForm({
                ...INITIAL_ASSET_FORM,
                purchase_date: assetToday(),
                branch_id: targetBranch || "",
            });
        }
    }, [formMode, formAssetId, assets, editingAsset, targetBranch]);

    const assetModal = canManage && (formMode === "create" || (formMode === "edit" && !!editingAsset));

    const closeAssetForm = useCallback(() => {
        setEditingAsset(null);
        setAssetForm({ ...INITIAL_ASSET_FORM, purchase_date: assetToday(), branch_id: targetBranch || "" });
        setSearchParams((current) => {
            if (!current.has("form") && !current.has("assetId")) return current;
            const next = new URLSearchParams(current);
            next.delete("form");
            next.delete("assetId");
            return next;
        });
    }, [targetBranch, setSearchParams]);

    const setAssetModal = useCallback(
        (open: boolean) => {
            if (!open) closeAssetForm();
        },
        [closeAssetForm],
    );

    const openCreateAsset = useCallback(
        (category = "") => {
            if (!canManage) return;
            setEditingAsset(null);
            setAssetForm({
                ...INITIAL_ASSET_FORM,
                purchase_date: assetToday(),
                branch_id: targetBranch || "",
                category,
            });
            setSearchParams((current) => {
                const next = new URLSearchParams(current);
                next.set("form", "create");
                next.delete("assetId");
                next.delete("detail");
                return next;
            });
        },
        [canManage, targetBranch, setSearchParams],
    );

    const handleAssignAsset = useCallback(
        async (asset: ITAsset, employeeId: string, record: AssetRecordInfo = {}) => {
            if (!canManage || mutationPending.current) return false;
            mutationPending.current = true;
            try {
                await api.post("/it/assets/assignments", { employee_id: employeeId, assignments: [{
                    asset_id: asset.id, date: record.date || assetToday(), remark: record.remark?.trim() || 'Asset assigned',
                    assign_for: record.assign_for || 'Full Day', to_date_never: record.to_date_never ?? true,
                    to_date: record.to_date_never === false ? record.to_date ?? null : null,
                    assign_note: record.assign_note, attachments: record.attachments,
                }] });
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
                await api.post(mode === "assign" ? "/it/assets/assignments" : "/it/assets/returns", body);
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
                const body = { date: record.date || assetToday(), remark: record.remark?.trim() || 'Asset returned',
                    return_note: record.return_note, attachments: record.attachments };
                if (record.expected_assignment_id) {
                    await api.post(`/it/assets/assignments/${encodeURIComponent(record.expected_assignment_id)}/return`, body);
                } else {
                    const cycles = await api.get<Array<{ id: string }>>(`/it/assets/assignments?${new URLSearchParams({ asset_id: asset.id, status: 'assigned' })}`);
                    await api.post('/it/assets/returns', { ...body, employee_id: asset.employee_id,
                        assets: [{ asset_id: asset.id, expected_assignment_id: cycles[0]?.id ?? null, return_note: record.return_note }] });
                }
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
            const model = assetForm.branch_model.trim();
            if (!model || !canManage || savingAsset) return;
            if (assetForm.status === "active" && !assetForm.employee_id) {
                toast(appUiText("Error"), appUiText("Select employee"), "error");
                return;
            }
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
                    name: model,
                    ...(policy.tagging ? { asset_tag: Number(assetForm.quantity) > 1 ? null : resolvedTag } : {}),
                    quantity: Number(assetForm.quantity) || 1,
                    type: resolvedType,
                    use_for: assetForm.use_for.trim() || null,
                    brand: assetForm.brand || null,
                    branch_model: model,
                    specs: assetForm.specs.trim() || null,
                    lifecycle_years: assetForm.lifecycle_years === "" ? null : Number(assetForm.lifecycle_years),
                    vendor_supplier: assetForm.vendor_supplier.trim() || null,
                    vendor_phone: assetForm.vendor_phone.trim() || null,
                    vendor_telegram: assetForm.vendor_telegram.trim() || null,
                    ...warrantyPayload(assetForm),
                    category: resolvedCategory,
                    purchase_date: assetForm.purchase_date || null,
                    description: assetForm.description || null,
                    condition: assetForm.condition || null,
                    condition_notes: assetForm.condition_notes?.trim() || null,
                    price: Number(assetForm.price) || 0,
                    price_currency: assetForm.price_currency || "USD",
                    site: assetForm.site || null,
                    imei: assetForm.imei?.trim() || null,
                    phone_number: assetForm.phone_number?.trim() || null,
                    asset_status_id: assetForm.asset_status_id || null,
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

            closeAssetForm();
            toast(
                appUiText("Asset Registered"),
                appUiText("Added {{count}} unit(s) of {{name}} to asset inventory.", {
                    count: createdCount,
                    name: model,
                }),
                "success",
            );
            loadData();
        },
        [assetForm, canManage, savingAsset, targetBranch, loadData, categories, closeAssetForm],
    );

    const openEditAsset = useCallback(
        (asset: ITAsset) => {
            if (!canManage) return;
            setAssetForm(formFromAsset(asset, targetBranch));
            setEditingAsset(asset);
            setSearchParams((current) => {
                const next = new URLSearchParams(current);
                next.set("form", "edit");
                next.set("assetId", asset.id);
                next.delete("detail");
                return next;
            });
        },
        [canManage, targetBranch, setSearchParams],
    );

    const handleSaveAssetEdit = useCallback(
        async (e: React.FormEvent) => {
            e.preventDefault();
            const model = assetForm.branch_model.trim();
            if (!model || !editingAsset || !canManage || savingAsset) return;
            if (assetForm.status === "active" && !assetForm.employee_id) {
                toast(appUiText("Error"), appUiText("Select employee"), "error");
                return;
            }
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
                await api.patch(`/it/assets/${encodeURIComponent(editingAsset.id)}`, {
                    name: model,
                    ...(policy.tagging ? { asset_tag: assetForm.asset_tag } : {}),
                    type: resolvedType,
                    use_for: assetForm.use_for.trim() || null,
                    brand: assetForm.brand || null,
                    branch_model: model,
                    specs: assetForm.specs.trim() || null,
                    lifecycle_years: assetForm.lifecycle_years === "" ? null : Number(assetForm.lifecycle_years),
                    vendor_supplier: assetForm.vendor_supplier.trim() || null,
                    vendor_phone: assetForm.vendor_phone.trim() || null,
                    vendor_telegram: assetForm.vendor_telegram.trim() || null,
                    ...warrantyPayload(assetForm),
                    category: resolvedCategory,
                    description: assetForm.description || null,
                    condition: assetForm.condition || null,
                    condition_notes: assetForm.condition_notes?.trim() || null,
                    price: Number(assetForm.price) || 0,
                    price_currency: assetForm.price_currency || "USD",
                    site: assetForm.site || null,
                    imei: assetForm.imei?.trim() || null,
                    phone_number: assetForm.phone_number?.trim() || null,
                    ...((assetForm.asset_status_id || null) !== (editingAsset.asset_status_id || null)
                        ? { asset_status_id: assetForm.asset_status_id || null } : {}),
                    ...(policy.serial ? { serial_number: assetForm.serial_number || null } : {}),
                    purchase_date: assetForm.purchase_date || null,
                    ...(resolvedBranch !== editingAsset.branch_id ? { branch_id: resolvedBranch } : {}),
                    ...(assetForm.status !== editingAsset.status ? { status: assetForm.status } : {}),
                    ...((assetForm.employee_id || null) !== (editingAsset.employee_id || null)
                        ? { employee_id: assetForm.employee_id || null } : {}),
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

            closeAssetForm();
            toast(appUiText("Asset Updated"), appUiText("Asset record details updated."), "success");
            loadData();
        },
        [editingAsset, canManage, savingAsset, assetForm, targetBranch, loadData, categories, closeAssetForm],
    );

    /** `quiet` skips the toast and reload so a batch can report once via finishAssetDeletes. */
    const handleDeleteAsset = useCallback(
        async (asset: ITAsset, quiet = false) => {
            if (!canManage || mutationPending.current) return false;
            mutationPending.current = true;
            try {
                await api.delete(`/it/assets/${encodeURIComponent(asset.id)}`);
                if (quiet) return true;
                toast(appUiText("Asset Removed"), appUiText("Moved to Recycle Bin."), "success");
                await loadData();
                return true;
            } catch (error) {
                if (quiet) return false;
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

    /** One summary toast and one reload after a batch of quiet deletes. */
    const finishAssetDeletes = useCallback(
        async (removed: number, failed: number) => {
            if (removed)
                toast(
                    appUiText("Assets Removed"),
                    `${removed} ${appUiText(removed === 1 ? "asset moved to Recycle Bin." : "assets moved to Recycle Bin.")}`,
                    "success",
                );
            if (failed)
                toast(
                    appUiText("Error"),
                    `${failed} ${appUiText(failed === 1 ? "asset could not be deleted." : "assets could not be deleted.")}`,
                    "error",
                );
            if (removed) await loadData();
        },
        [loadData],
    );

    const handleChangeAssetRecord = useCallback(
        async (id: string, revision: string, values?: AssetRecordEdit, force = false, part: "assignment" | "return" = "assignment") => {
            if (!canManage || mutationPending.current) return false;
            mutationPending.current = true;
            try {
                const body = { expected_revision: revision, ...values, ...(force ? { force: true } : {}) };
                const url = `/it/assets/assignments/${encodeURIComponent(id)}?part=${part}`;
                if (values) await api.patch(url, body);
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

    /** Saves only the attachment list, used by upload/remove on the asset detail page. */
    const handleUpdateAssetAttachments = useCallback(
        async (id: string, attachments: NonNullable<ITAsset["attachments"]>) => {
            if (!canManage || mutationPending.current) return false;
            mutationPending.current = true;
            try {
                await api.patch(`/it/assets/${encodeURIComponent(id)}`, { attachments });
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

    return {
        handleAssetBatch,
        handleChangeAssetRecord,
        handleUpdateAssetAttachments,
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
        finishAssetDeletes,
    };
}
