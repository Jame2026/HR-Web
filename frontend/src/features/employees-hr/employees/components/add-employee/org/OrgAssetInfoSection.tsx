import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { HistoryEntry, HistoryField } from "../personal/HistoryEntry";
import { memo } from "react";
import type { EmployeeFormState, EmployeeAssetBookingItem } from "../../../types";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

interface OrgAssetInfoSectionProps {
  form: EmployeeFormState;
  onChange: (field: keyof EmployeeFormState, value: any) => void;
}

export const OrgAssetInfoSection = memo(function OrgAssetInfoSection({
  form,
  onChange,
}: OrgAssetInfoSectionProps) {
  const $ui = useAppUiText();
  const assets: EmployeeAssetBookingItem[] = form.asset_bookings || [];

  const handleAddRow = () => {
    const newAsset: EmployeeAssetBookingItem = {
      id: `asset-${Date.now()}`,
      name: "",
      category: "IT Equipment",
      tag: "",
      assign_for: "Full Day",
      from_date: new Date().toISOString().split("T")[0],
      to_date_never: true,
      to_date: "",
      remark: "",
      status: "Assigned",
    };
    onChange("asset_bookings", [...assets, newAsset]);
  };

  const handleRemoveRow = (index: number) => {
    const updated = assets.filter((_, i) => i !== index);
    onChange("asset_bookings", updated);
  };

  const handleUpdateRow = (index: number, field: keyof EmployeeAssetBookingItem, val: any) => {
    const updated = [...assets];
    updated[index] = { ...updated[index], [field]: val };
    onChange("asset_bookings", updated);
  };

  return (
    <div className="pt-4 border-t border-border w-full space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-[12px] font-bold text-primary uppercase tracking-wider">{$ui("Asset Info")}</h3>
        <button
          type="button"
          onClick={handleAddRow}
          className="w-6 h-6 rounded-none border border-primary text-primary hover:bg-blue-50 flex items-center justify-center text-sm transition-colors cursor-pointer"
          title={$ui("Add Asset")}
        >
          <i className="ri-add-line" />
        </button>
      </div>

      <div className="space-y-3">
        {assets.length === 0 ? (
          <div className="border border-dashed border-border bg-muted px-3 py-4 text-center text-xs text-muted-foreground">{$ui("Empty Employee Assets")}</div>
        ) : assets.map((item, idx) => (
          <HistoryEntry key={item.id || idx} title={$ui("Asset")} index={idx} onRemove={() => handleRemoveRow(idx)}>
            <HistoryField label={$ui("Issue Date")}>
              <DatePickerDMY
                value={item.from_date || ""}
                onChange={(iso) => handleUpdateRow(idx, "from_date", iso)}
                className="w-full px-2 py-1 rounded-none border border-border text-xs focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary bg-white"
              />
            </HistoryField>
            <HistoryField label={$ui("Item Description")}>
              <input
                type="text"
                placeholder={$ui("e.g. MacBook Pro M2")}
                value={item.name || ""}
                onChange={(e) => handleUpdateRow(idx, "name", e.target.value)}
                className="w-full px-2 py-1 rounded-none border border-border text-xs focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </HistoryField>
            <HistoryField label={$ui("Qty")}>
              <input
                type="number"
                min={1}
                value={1}
                readOnly
                className="w-full px-2 py-1 rounded-none border border-border text-xs text-center font-mono focus:outline-none bg-muted"
              />
            </HistoryField>
            <HistoryField label={$ui("Remark")} wide>
              <input
                type="text"
                placeholder={$ui("Remark")}
                value={item.remark || ""}
                onChange={(e) => handleUpdateRow(idx, "remark", e.target.value)}
                className="w-full px-2 py-1 rounded-none border border-border text-xs focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </HistoryField>
            <HistoryField label={$ui("Attachment")}>
              <span className="text-xs text-muted-foreground">{$ui("No file")}</span>
            </HistoryField>
          </HistoryEntry>
        ))}
      </div>
    </div>
  );
});
