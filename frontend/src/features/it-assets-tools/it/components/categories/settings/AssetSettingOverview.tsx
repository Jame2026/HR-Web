import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AssetCategoryCardConfig } from "../../../constants";
import type { AssetSettingData } from "../types";
import { taggingNumberPattern } from "./taggingNumberPattern";

interface AssetSettingOverviewProps {
    settings: AssetSettingData;
    canManage?: boolean;
    categories: AssetCategoryCardConfig[];
    onStartEdit: () => void;
}

export const AssetSettingOverview = memo(function AssetSettingOverview({
    settings,
    canManage = false,
    categories,
    onStartEdit,
}: AssetSettingOverviewProps) {
    const $ui = useAppUiText();
    const isConfigured = !!settings.propertyOf || Object.keys(settings.categoryTags).length > 0;

    return (
        <div className="space-y-4">
            {/* Top Row: Title & Action Button */}
            <div className="flex items-center justify-between pt-2">
                <h2 className="text-xl font-normal text-foreground tracking-tight">{$ui("Asset Setting")}</h2>

                {canManage && (
                    <button
                        type="button"
                        onClick={onStartEdit}
                        className="px-4 py-2 rounded-md bg-primary hover:bg-primary text-primary-foreground text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer shadow-none"
                    >
                        <i className="ri-edit-box-line text-sm" />
                        <span>{$ui("Edit Asset Setting")}</span>
                    </button>
                )}
            </div>

            {/* Setting Content Area */}
            {!isConfigured ? (
                <div className="bg-white rounded-md border border-border p-8 text-center text-xs text-muted-foreground font-medium">
                    {$ui("No records found")}
                </div>
            ) : (
                <div className="bg-white rounded-md border border-border shadow-none overflow-hidden">
                    <div className="p-4 border-b border-border bg-muted flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <span className="text-[11px] font-medium text-muted-foreground tracking-normal block">
                                {$ui("Property Owner")}
                            </span>
                            <p className="text-sm font-medium text-foreground mt-0.5">
                                {settings.propertyOf || $ui("General Organization")}
                            </p>
                        </div>

                        <div>
                            <span className="text-[11px] font-medium text-muted-foreground tracking-normal block">
                                {$ui("Tagging Number Pattern")}
                            </span>
                            <p className="text-xs font-mono font-medium text-primary mt-0.5">
                                {taggingNumberPattern(settings)}
                            </p>
                        </div>

                        <div>
                            <span className="text-[11px] font-medium text-muted-foreground tracking-normal block">
                                {$ui("Tagging Mode")}
                            </span>
                            <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded text-xs font-medium bg-blue-50 text-primary border border-blue-200">
                                {settings.taggingMode}
                            </span>
                        </div>
                    </div>

                    {/* Category Tags Table */}
                    <div className="p-4">
                        <h4 className="text-xs font-medium text-foreground tracking-normal mb-3">
                            {$ui("Category Tag Mapping")}
                        </h4>
                        <div className="border border-border rounded-md overflow-hidden bg-white">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-muted border-b border-border text-foreground font-medium">
                                    <tr>
                                        <th className="py-2.5 px-3 w-12 text-center">{$ui("No.")}</th>
                                        <th className="py-2.5 px-4">{$ui("Name")}</th>
                                        <th className="py-2.5 px-4 w-40">{$ui("Tag")}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {categories.map((c, idx) => (
                                        <tr key={c.id} className="hover:bg-accent">
                                            <td className="py-2.5 px-3 text-center text-muted-foreground font-medium">
                                                {idx + 1}
                                            </td>
                                            <td className="py-2.5 px-4 font-medium text-foreground">{c.name}</td>
                                            <td className="py-2.5 px-4 font-mono font-medium text-foreground">
                                                {settings.categoryTags[c.id] || c.tag || "-"}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
});
