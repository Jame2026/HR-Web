import { useState, useEffect, useRef, memo } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { uiText } from "@/i18n/ui-text";
import type { AssetCategoryCardConfig } from "../../constants";
import type { AssetSettingData, AssetTaggingUpdate } from "./types";
import { AssetSettingOverview } from "./settings/AssetSettingOverview";
import { AssetSettingEditForm } from "./settings/AssetSettingEditForm";
import { AssetSelect } from "../shared/AssetSelect";
import { useBranchScope } from "@/context/BranchContext";

export type { AssetSettingData };

interface AssetSettingViewProps {
    branchId: string | null;
    categories: AssetCategoryCardConfig[];
    canManage?: boolean;
    onUpdateCategoryTags?: (tagsMap: Record<string, string>, tagging: AssetTaggingUpdate) => Promise<boolean>;
}

const STORAGE_KEY = "hr_asset_settings_config";

const DEFAULT_SETTINGS: AssetSettingData = {
    propertyOf: "",
    taggingMode: "Auto",
    prefix: "",
    tagSegment: "Tag",
    sequenceNumber: "0001",
    categoryTags: {},
};

export const AssetSettingView = memo(function AssetSettingView({
    branchId,
    categories,
    canManage = false,
    onUpdateCategoryTags,
}: AssetSettingViewProps) {
    const { visibleBranches, setSelectedBranchId, isSuperAdmin, isHrDivision } = useBranchScope();
    const businessUnitName = visibleBranches.find((branch) => branch.id === branchId)?.name || "";
    // The edit form lives in the URL (form=edit-tagging) so refresh, Back and shared links keep it open.
    const [params, setParams] = useSearchParams();
    const isEditing = canManage && params.get("form") === "edit-tagging";
    const setIsEditing = (editing: boolean) =>
        setParams(
            (current) => {
                const next = new URLSearchParams(current);
                if (editing) next.set("form", "edit-tagging");
                else next.delete("form");
                return next;
            },
            { replace: !editing },
        );
    const editPrepared = useRef(false);
    const [settings, setSettings] = useState<AssetSettingData>(DEFAULT_SETTINGS);
    const [version, setVersion] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [reload, setReload] = useState(0);
    const [saving, setSaving] = useState(false);
    const pending = useRef(false);
    const [formData, setFormData] = useState<AssetSettingData>(settings);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(false);
        if (!branchId) {
            setLoading(false);
            return;
        }
        api.get<{ version: string | null; settings: Omit<AssetSettingData, "categoryTags"> }>(
            `/it/assets/tagging?${new URLSearchParams({ branchId })}`,
        )
            .then((config) => {
                if (cancelled) return;
                let loaded = { ...DEFAULT_SETTINGS, ...config.settings };
                // Legacy preferences were browser-wide. Only offer them for their matching BU.
                if (!config.version) {
                    try {
                        const legacy = localStorage.getItem(STORAGE_KEY);
                        if (legacy) {
                            const previous = JSON.parse(legacy);
                            if (businessUnitName && previous.propertyOf === businessUnitName)
                                loaded = { ...loaded, ...previous };
                        }
                    } catch {
                        /* Use server defaults when browser storage is unavailable. */
                    }
                }
                setSettings(loaded);
                setVersion(config.version);
            })
            .catch(() => {
                if (!cancelled) setError(true);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [branchId, businessUnitName, reload]);

    const prepareEdit = () => {
        const initialTags: Record<string, string> = {};
        categories.forEach((c) => {
            if (c.tag) {
                initialTags[c.id] = c.tag;
            }
        });

        setFormData({
            ...settings,
            categoryTags: initialTags,
        });
        editPrepared.current = true;
    };
    const handleStartEdit = () => {
        prepareEdit();
        setIsEditing(true);
    };
    // Opened from the URL (refresh or shared link): fill the form once the saved settings have loaded.
    useEffect(() => {
        if (!isEditing) {
            editPrepared.current = false;
            return;
        }
        if (!loading && !error && !editPrepared.current) prepareEdit();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isEditing, loading, error]);

    const handleSave = async () => {
        if (!canManage || !branchId || pending.current || loading || error) return;
        pending.current = true;
        setSaving(true);
        try {
            const { categoryTags: _tags, ...tagging } = formData;
            // The branch ID scopes storage; retain its name for compatibility with older clients.
            tagging.propertyOf = businessUnitName;
            if (
                !onUpdateCategoryTags ||
                !(await onUpdateCategoryTags(formData.categoryTags, { version, settings: tagging }))
            )
                return;
            setSettings(formData);
            try {
                localStorage.removeItem(STORAGE_KEY);
            } catch {
                /* Server settings are already saved. */
            }
            setIsEditing(false);
            setLoading(true);
            setReload((value) => value + 1);
        } catch (e) {
            toast(uiText("Error"), e instanceof Error ? e.message : uiText("Failed to save"), "error");
        } finally {
            pending.current = false;
            setSaving(false);
        }
    };

    const handleDiscard = () => {
        setFormData(settings);
        setIsEditing(false);
    };

    const hasUnsavedChanges = isEditing && (
        (["taggingMode", "prefix", "tagSegment", "sequenceNumber"] as const).some(
            (key) => formData[key] !== settings[key],
        ) || categories.some((category) => (formData.categoryTags[category.id] ?? "") !== (category.tag || ""))
    );
    const businessUnitSelector = (
        <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[140px_1fr]">
            <label htmlFor="tagging-business-unit" className="text-xs font-medium text-foreground sm:text-right">
                {uiText("Business Unit (BU)")}
                <span className="text-rose-500" aria-hidden="true">*</span>
            </label>
            <div className="w-full max-w-md space-y-1.5">
                <AssetSelect
                    id="tagging-business-unit"
                    aria-label={uiText("Business Unit (BU)")}
                    required
                    value={branchId || ""}
                    disabled={saving || hasUnsavedChanges || !(isSuperAdmin || isHrDivision)}
                    onChange={(event) => setSelectedBranchId(event.target.value)}
                    className="w-full max-w-md text-xs"
                >
                    <option value="" disabled>{uiText("Select Business Unit (BU)")}</option>
                    {visibleBranches.map((branch) => (
                        <option key={branch.id} value={branch.id}>{branch.name}</option>
                    ))}
                </AssetSelect>
                {hasUnsavedChanges && (
                    <p className="text-xs text-muted-foreground">
                        {uiText("Save or discard changes before switching BUs.")}
                    </p>
                )}
            </div>
        </div>
    );

    return (
        <div className="space-y-4">
            {(loading || error || !branchId) && businessUnitSelector}
            {loading ? (
                <p>{uiText("Loading...")}</p>
            ) : error ? (
                <p role="alert">
                    {uiText("Failed to load asset options. Refresh to try again.")}{" "}
                    <button type="button" onClick={() => setReload((value) => value + 1)}>
                        {uiText("Retry")}
                    </button>
                </p>
            ) : !branchId ? null : (
                <fieldset disabled={saving || !branchId} className="min-w-0 border-0 p-0 m-0">
                    {!isEditing ? (
                        <AssetSettingOverview
                            businessUnitSelector={businessUnitSelector}
                            businessUnitName={businessUnitName}
                            settings={{
                                ...settings,
                                categoryTags: Object.fromEntries(
                                    categories.map((category) => [category.id, category.tag || ""]),
                                ),
                            }}
                            categories={categories}
                            onStartEdit={handleStartEdit}
                            canManage={canManage}
                        />
                    ) : (
                        <AssetSettingEditForm
                            businessUnitSelector={businessUnitSelector}
                            formData={formData}
                            setFormData={setFormData}
                            categories={categories}
                            onSave={handleSave}
                            saving={saving}
                            onDiscard={handleDiscard}
                        />
                    )}
                </fieldset>
            )}
        </div>
    );
});
