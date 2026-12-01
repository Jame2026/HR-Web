import { useState, useEffect, useRef, memo } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { uiText } from "@/i18n/ui-text";
import type { AssetCategoryCardConfig } from "../../constants";
import type { AssetSettingData, AssetTaggingUpdate } from "./types";
import { AssetSettingOverview } from "./settings/AssetSettingOverview";
import { AssetSettingEditForm } from "./settings/AssetSettingEditForm";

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
                // Offer the former browser preferences on the first save to the server.
                if (!config.version) {
                    try {
                        const legacy = localStorage.getItem(STORAGE_KEY);
                        if (legacy) loaded = { ...loaded, ...JSON.parse(legacy) };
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
    }, [branchId, reload]);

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

    return (
        <div className="space-y-4">
            {loading ? (
                <p>{uiText("Loading...")}</p>
            ) : error ? (
                <p role="alert">
                    {uiText("Failed to load asset options. Refresh to try again.")}{" "}
                    <button type="button" onClick={() => setReload((value) => value + 1)}>
                        {uiText("Retry")}
                    </button>
                </p>
            ) : (
                <fieldset disabled={saving || !branchId} className="min-w-0 border-0 p-0 m-0">
                    {!isEditing ? (
                        <AssetSettingOverview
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
                            formData={formData}
                            setFormData={setFormData}
                            categories={categories}
                            onSave={handleSave}
                            onDiscard={handleDiscard}
                        />
                    )}
                </fieldset>
            )}
        </div>
    );
});
