import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useEffect, useState, useMemo } from "react";
import { api } from "@/shared/lib/apiClient";
import type { Employee, EmployeeAssetBookingItem } from "../../types";
import { EmployeeMovementAttachmentSection } from "./movements/EmployeeMovementAttachmentSection";

interface DBAssetRecord {
  id: string;
  name: string;
  asset_tag: string;
  type?: string;
  serial_number?: string;
  status: string;
  created_at?: string;
  assigned_date?: string;
  remark?: string;
}

interface AssetInfoCardProps {
  employee: Employee;
  onCountLoaded?: (count: number) => void;
}

interface DisplayAssetItem {
  id: string;
  assetName: string;
  assignedDate: string;
  remark: string;
  status: string;
}

export const AssetInfoCard: React.FC<AssetInfoCardProps> = ({ employee, onCountLoaded }) => {
  const $ui = useAppUiText();
  const [dbAssets, setDbAssets] = useState<DBAssetRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // 1. Assets booked directly on employee record
  const bookedAssets = useMemo(() => {
    return (
      (employee?.asset_bookings as (EmployeeAssetBookingItem & {
        assigned_date?: string;
        item_description?: string;
        issue_date?: string;
      })[]) || []
    );
  }, [employee?.asset_bookings]);

  // 2. Fetch IT assets from database
  useEffect(() => {
    if (!employee?.id) {
      setLoading(false);
      return;
    }
    let isCancelled = false;

    const fetchAssets = async () => {
      setLoading(true);
      try {
        const data = await api.get<DBAssetRecord[]>(`/employees/${encodeURIComponent(employee.id)}/assets`);

        if (isCancelled) return;
        setDbAssets(data);
      } catch (err) {
        console.warn("Could not load assigned assets:", err);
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

  // Combine and deduplicate
  const assetList: DisplayAssetItem[] = useMemo(() => {
    const list: DisplayAssetItem[] = [];

    // Add booked assets
    bookedAssets.forEach((b, idx) => {
      list.push({
        id: b.id || `booked-${idx}`,
        assetName: b.name || b.tag || b.item_description || "-",
        assignedDate: b.assigned_date || b.from_date || b.issue_date || "",
        remark: b.remark || "",
        status: b.status || "Assigned",
      });
    });

    // Add DB assets if not duplicate
    dbAssets.forEach((d) => {
      const isDuplicate = list.some(
        (existing) =>
          (d.asset_tag && existing.assetName.toLowerCase().includes(d.asset_tag.toLowerCase())) ||
          (d.name && existing.assetName.toLowerCase().includes(d.name.toLowerCase()))
      );
      if (!isDuplicate) {
        list.push({
          id: d.id,
          assetName: d.name ? `${d.name}${d.asset_tag ? ` (${d.asset_tag})` : ""}` : d.asset_tag || "-",
          assignedDate: d.assigned_date || d.created_at ? (d.assigned_date || d.created_at?.split("T")[0] || "") : "",
          remark: d.remark || "",
          status: d.status || "Assigned",
        });
      }
    });

    return list;
  }, [bookedAssets, dbAssets]);

  useEffect(() => {
    onCountLoaded?.(assetList.length);
  }, [assetList.length, onCountLoaded]);

  return (
    <div className="bg-white border border-border rounded-sm sm:rounded-md p-5 sm:p-6 shadow-xs">
      <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider mb-4">{$ui("ASSET INFO")}</h3>

      <div className="overflow-x-auto border border-border rounded-xs">
        <table className="w-full text-left text-[13px] border-collapse">
          <thead>
            <tr className="bg-white border-b border-border text-foreground font-semibold">
              <th className="py-2.5 px-3 border-r border-border w-16">{$ui("No.")}</th>
              <th className="py-2.5 px-3 border-r border-border">{$ui("Asset")}</th>
              <th className="py-2.5 px-3 border-r border-border w-44">{$ui("Assigned Date")}</th>
              <th className="py-2.5 px-3 border-r border-border">{$ui("Remark")}</th>
              <th className="py-2.5 px-3 w-32">{$ui("Status")}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-muted-foreground">
                  <div className="inline-flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
                    <span>{$ui("Loading assets...")}</span>
                  </div>
                </td>
              </tr>
            ) : assetList.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="py-5 text-center font-bold text-foreground text-[13px] tracking-tight"
                >{$ui("No records found")}</td>
              </tr>
            ) : (
              assetList.map((item, idx) => (
                <tr
                  key={item.id || idx}
                  className="border-b last:border-b-0 border-border hover:bg-accent text-foreground"
                >
                  <td className="py-2 px-3 border-r border-border">
                    {idx + 1}
                  </td>
                  <td className="py-2 px-3 border-r border-border text-foreground font-medium">
                    {item.assetName}
                  </td>
                  <td className="py-2 px-3 border-r border-border">
                    {item.assignedDate || ""}
                  </td>
                  <td className="py-2 px-3 border-r border-border">
                    {item.remark || ""}
                  </td>
                  <td className="py-2 px-3">
                    {item.status}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* 2. Attachment Info */}
      <EmployeeMovementAttachmentSection employee={employee} categoryKey="asset" />
    </div>
  );
};
