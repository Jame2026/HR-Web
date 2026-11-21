import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { type AssetCategoryType, type AssetCategoryFormData } from "../types";

interface CategoryFormBasicFieldsProps {
  formData: AssetCategoryFormData;
  categoryTypes: AssetCategoryType[];
  existingType?: string;
  loading: boolean;
  onChange: (updater: (p: AssetCategoryFormData) => AssetCategoryFormData) => void;
}

export const CategoryFormBasicFields = memo(function CategoryFormBasicFields({
  formData,
  categoryTypes,
  existingType,
  loading,
  onChange,
}: CategoryFormBasicFieldsProps) {
  const $ui = useAppUiText();
  const activeTypes = categoryTypes.filter(type => type.status === "Active");
  return (
    <>
      {/* 1. Name Field */}
      <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
        <label htmlFor="asset-category-name" className="text-xs font-medium text-foreground sm:text-right pr-1">{$ui("Name")}<span aria-hidden="true" className="text-red-500">*</span>
        </label>
        <div>
          <input id="asset-category-name"
            type="text"
            required
            placeholder={$ui("Category Name")}
            value={formData.name}
            onChange={(e) => onChange((p) => ({ ...p, name: e.target.value }))}
            className="w-full px-3 py-1.5 rounded border border-input text-xs text-foreground placeholder-gray-400 focus:outline-none focus:border-primary bg-white transition-colors"
          />
        </div>
      </div>

      {/* 2. Saved Category Type */}
      <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-start gap-4">
        <label htmlFor="asset-category-type" className="text-xs font-medium text-foreground sm:text-right pr-1 pt-1.5">{$ui("Type")}<span aria-hidden="true" className="text-red-500">*</span>
        </label>
        <div className="w-full space-y-2">
          <select id="asset-category-type"
            required
            disabled={loading}
            value={formData.type}
            onChange={(e) => onChange((p) => ({ ...p, type: e.target.value }))}
            className="w-full px-3 py-1.5 rounded border border-input text-xs text-foreground bg-white focus:outline-none focus:border-primary cursor-pointer transition-colors"
          >
            <option value="">{$ui("Select")}</option>
            {existingType && !activeTypes.some(type => type.name === existingType) && <option value={existingType} disabled>{existingType}</option>}
            {activeTypes.map(type => <option key={type.id} value={type.name}>{type.name}</option>)}
          </select>
          {!loading && activeTypes.length === 0 && <p className="text-xs text-muted-foreground">{$ui("No active category types. Add one under Category → Setting.")}</p>}
        </div>
      </div>

      {/* 3. Tag Field */}
      <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
        <label htmlFor="asset-category-tag" className="text-xs font-medium text-foreground sm:text-right pr-1">{$ui("Tag")}</label>
        <div>
          <input id="asset-category-tag"
            type="text"
            placeholder={$ui("Tag")}
            value={formData.tag}
            onChange={(e) => onChange((p) => ({ ...p, tag: e.target.value }))}
            className="w-full px-3 py-1.5 rounded border border-input text-xs text-foreground placeholder-gray-400 focus:outline-none focus:border-primary bg-white transition-colors font-mono"
          />
        </div>
      </div>

      {/* 4. Seller / Vendor Name */}
      <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
        <label htmlFor="asset-category-sellerName" className="text-xs font-medium text-foreground sm:text-right pr-1">{$ui("Seller Name")}</label>
        <div>
          <input id="asset-category-sellerName"
            type="text"
            placeholder={$ui("Seller / Vendor Name")}
            value={formData.sellerName || ""}
            onChange={(e) => onChange((p) => ({ ...p, sellerName: e.target.value }))}
            className="w-full px-3 py-1.5 rounded border border-input text-xs text-foreground placeholder-gray-400 focus:outline-none focus:border-primary bg-white transition-colors"
          />
        </div>
      </div>

      {/* 5. Purchase Invoice / PO Ref */}
      <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
        <label htmlFor="asset-category-invoiceRef" className="text-xs font-medium text-foreground sm:text-right pr-1">{$ui("Invoice / PO Ref")}</label>
        <div>
          <input id="asset-category-invoiceRef"
            type="text"
            placeholder={$ui("Invoice or Purchase Order Ref #")}
            value={formData.invoiceRef || ""}
            onChange={(e) => onChange((p) => ({ ...p, invoiceRef: e.target.value }))}
            className="w-full px-3 py-1.5 rounded border border-input text-xs text-foreground placeholder-gray-400 focus:outline-none focus:border-primary bg-white transition-colors"
          />
        </div>
      </div>

      {/* 6. Clean Single Serial Number Field */}
      <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
        <label htmlFor="asset-category-serialNumber" className="text-xs font-medium text-foreground sm:text-right pr-1">{$ui("Serial Number")}</label>
        <div>
          <input id="asset-category-serialNumber"
            type="text"
            placeholder={$ui("Serial Number")}
            value={formData.serialNumber || ""}
            onChange={(e) => onChange((p) => ({ ...p, serialNumber: e.target.value }))}
            className="w-full px-3 py-1.5 rounded border border-input text-xs text-foreground font-mono placeholder-gray-400 focus:outline-none focus:border-primary bg-white transition-colors"
          />
        </div>
      </div>
    </>
  );
});
