import { AssetExportMenu } from "@/features/it-assets-tools/it/components/assets/AssetExportMenu";
import { exportAssetRows } from "@/features/it-assets-tools/it/exportUtils";
import { useAssetDetail } from "@/features/it-assets-tools/it/hooks/useAssetDetail";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "@/components/Toast";
import { api } from "@/shared/lib/apiClient";
import { AssetDetails, type AssetDetailsRecord } from "@/features/it-assets-tools/it/components/assets/AssetDetails";
import { formatAssetDate } from "@/features/it-assets-tools/it/assetDates";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import "@/features/it-assets-tools/it/asset-ui.css";
import type { Employee } from "../../types";
import { EmployeeMovementAttachmentSection } from "./movements/EmployeeMovementAttachmentSection";

type EmployeeAssetRecord = AssetDetailsRecord & {
  management?: boolean;
  /** Returned rows carry the asset id separately (their id is the return record). */
  asset_id?: string | null;
  /** True when the asset was deleted after this return (history only). */
  asset_deleted?: boolean;
  /** Set when this returned asset is now under repair. */
  repair_started_at?: string | null;
};

interface AssetInfoCardProps {
  employee: Employee;
  onCountLoaded?: (count: number) => void;
}

export const AssetInfoCard: React.FC<AssetInfoCardProps> = ({ employee, onCountLoaded }) => {
  const $ui = useAppUiText();
  const [dbAssets, setDbAssets] = useState<EmployeeAssetRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const { id: selectedId, open: openDetail, close: closeDetail } = useAssetDetail("employee-asset");
  const [loadError, setLoadError] = useState(false);
  useEffect(() => {
    if (!employee?.id) {
      setLoading(false);
      return;
    }
    let isCancelled = false;
    setDbAssets([]);
    setLoadError(false);

    const fetchAssets = async () => {
      setLoading(true);
      try {
        const data = await api.get<EmployeeAssetRecord[]>(`/employees/${encodeURIComponent(employee.id)}/assets`);

        if (isCancelled) return;
        setDbAssets(data);
      } catch (err) {
        if (!isCancelled) setLoadError(true);
        console.warn("Could not load employee assets:", err);
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    fetchAssets();

    return () => {
      isCancelled = true;
    };
  }, [employee.id]);

  // Reload without clearing the list, so an open detail page stays open.
  const refreshAssets = useCallback(async () => {
    try {
      setDbAssets(await api.get<EmployeeAssetRecord[]>(`/employees/${encodeURIComponent(employee.id)}/assets`));
    } catch (err) {
      console.warn("Could not refresh employee assets:", err);
    }
  }, [employee.id]);

  const selectedAsset = dbAssets.find((asset) => asset.id === selectedId);
  // Same upload/remove as the asset page; only for users who manage this asset, and not once it is deleted.
  const saveAttachments = selectedAsset?.management && !selectedAsset.asset_deleted
    ? async (attachments: NonNullable<AssetDetailsRecord["attachments"]>) => {
        const assetId = selectedAsset.asset_id || selectedAsset.id;
        try {
          await api.put(`/it/assets/${encodeURIComponent(assetId)}`, { attachments });
          await refreshAssets();
          return true;
        } catch (error) {
          toast($ui("Error"), error instanceof Error ? error.message : $ui("Failed to update asset"), "error");
          return false;
        }
      }
    : undefined;
  const assignedCount = dbAssets.filter((asset) => !asset.return_record).length;
  useEffect(() => {
    onCountLoaded?.(assignedCount);
  }, [assignedCount, onCountLoaded]);

  if (selectedAsset) return (
    <AssetDetails
      asset={selectedAsset}
      personal={!selectedAsset.management}
      employee={{
        name: formatKhmerFullName(employee),
        code: employee.employee_code,
        position: employee.position,
        department: employee.department,
      }}
      onClose={closeDetail}
      onAttachmentsChange={saveAttachments}
    />
  );

  return (
    <div className="bg-white border border-border rounded-sm sm:rounded-md p-5 sm:p-6 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[13px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">{$ui("ASSET INFO")}</h3>
        <AssetExportMenu disabled={loading || loadError || !dbAssets.length} onExport={(format) => exportAssetRows(
          dbAssets.map((asset) => ({
            Model: asset.branch_model?.trim() || asset.name,
            "Asset Tag": asset.asset_tag,
            Assigned: formatAssetDate(asset.assignment?.assigned_at ?? asset.return_record?.assigned_at),
            Return: formatAssetDate(asset.return_record?.returned_at),
            Repair: formatAssetDate(asset.repair_started_at),
            "Business Unit": asset.branches?.name,
            "Use For": asset.use_for,
            "Serial Number": asset.serial_number,
            "Asset Cost": asset.management ? asset.price : undefined,
            Currency: asset.management ? asset.price_currency : undefined,
            Location: asset.site,
            Condition: asset.condition,
          })), "employee_assets", format,
        )} />
      </div>

      <div className="overflow-x-auto border border-border rounded-xs">
        <table className="w-full min-w-[980px] text-left text-[13px] border-collapse">
          <thead>
            <tr className="bg-muted border-b border-border text-foreground font-semibold">
              <th className="py-2.5 px-3 border-r border-border w-16">{$ui("No.")}</th>
              <th scope="col" className="py-2.5 px-3">{$ui("Model")}</th>
              {["Assigned", "Return", "Repair"].map((label) => (
                <th key={label} scope="col" className="whitespace-nowrap py-2.5 px-3">{$ui(label)}</th>
              ))}
              {["Business Unit (BU)", "Use For", "Serial Number", "Asset Cost", "Location", "Condition"].map((label) => (
                <th key={label} scope="col" className="whitespace-nowrap py-2.5 px-3">{$ui(label)}</th>
              ))}
              <th className="py-2.5 px-3 w-32">{$ui("Actions")}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={12} className="py-6 text-center text-muted-foreground">
                  <div className="inline-flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
                    <span>{$ui("Loading assets...")}</span>
                  </div>
                </td>
              </tr>
            ) : loadError || dbAssets.length === 0 ? (
              <tr>
                <td
                  colSpan={12}
                  className="py-5 text-center font-bold text-foreground text-[13px] tracking-tight"
                >{$ui(loadError ? "Failed to load assets" : "No records found")}</td>
              </tr>
            ) : (
              dbAssets.map((item, idx) => (
                <tr
                  key={item.id}
                  className="border-b last:border-b-0 border-border hover:bg-accent text-foreground"
                >
                  <td className="py-2 px-3 border-r border-border">
                    {idx + 1}
                  </td>
                  <td className="py-2 px-3 border-r border-border text-foreground font-medium">
                    {item.branch_model?.trim() || item.name}
                    {item.asset_tag && <span className="mt-1 block text-xs text-muted-foreground">{item.asset_tag}</span>}
                  </td>
                  <td className="whitespace-nowrap py-2 px-3 border-r border-border">
                    {formatAssetDate(item.assignment?.assigned_at ?? item.return_record?.assigned_at)}
                  </td>
                  <td className="whitespace-nowrap py-2 px-3 border-r border-border">
                    {formatAssetDate(item.return_record?.returned_at)}
                  </td>
                  <td className="whitespace-nowrap py-2 px-3 border-r border-border">
                    {formatAssetDate(item.repair_started_at)}
                  </td>
                  <td className="px-3 py-2">{item.branches?.name || "—"}</td>
                  <td className="px-3 py-2">{item.use_for || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2">{item.serial_number || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                    {item.management && item.price != null
                      ? `${item.price_currency || "USD"} ${Number(item.price).toFixed(2)}`
                      : "—"}
                  </td>
                  <td className="px-3 py-2">{item.site || "—"}</td>
                  <td className="px-3 py-2">{item.condition || "—"}</td>
                  <td className="py-2 px-3">
                    <button
                      type="button"
                      onClick={() => openDetail(item.id)}
                      className="whitespace-nowrap rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-muted"
                    >
                      {$ui("View Details")}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Attachment Info */}
      <EmployeeMovementAttachmentSection employee={employee} categoryKey="asset" />
    </div>
  );
};
