import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { CATEGORY_TYPES, type AssetCategoryFormData } from "../types";

interface CategoryFormBasicFieldsProps {
  formData: AssetCategoryFormData;
  customType: string;
  setCustomType: (val: string) => void;
  onChange: (updater: (p: AssetCategoryFormData) => AssetCategoryFormData) => void;
}

export const CategoryFormBasicFields = memo(function CategoryFormBasicFields({
  formData,
  customType,
  setCustomType,
  onChange,
}: CategoryFormBasicFieldsProps) {
  const $ui = useAppUiText();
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

      {/* 2. Type Field with customizable 'Other' input */}
      <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-start gap-4">
        <label htmlFor="asset-category-type" className="text-xs font-medium text-foreground sm:text-right pr-1 pt-1.5">{$ui("Type")}<span aria-hidden="true" className="text-red-500">*</span>
        </label>
        <div className="w-full space-y-2">
          <select id="asset-category-type"
            value={formData.type}
            onChange={(e) => onChange((p) => ({ ...p, type: e.target.value }))}
            className="w-full px-3 py-1.5 rounded border border-input text-xs text-foreground bg-white focus:outline-none focus:border-primary cursor-pointer transition-colors"
          >
            {CATEGORY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          {formData.type === "Other" && (
            <input
              type="text"
              required
              placeholder={$ui("Type custom asset type...")}
              value={customType}
              onChange={(e) => setCustomType(e.target.value)}
              className="w-full px-3 py-1.5 rounded border border-input text-xs text-foreground placeholder-gray-400 focus:outline-none focus:border-primary bg-white transition-colors animate-in fade-in duration-100"
              autoFocus
            />
          )}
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
