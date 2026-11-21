import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { getCurrentIsoDatePlaceholder } from "@/components/common/datePlaceholders";
import type { AssetConditionItem, AssetFormState, Branch } from "../../types";
import type { AssetCategoryCardConfig } from "../../constants";

interface AssetModalFormFieldsProps {
  categories: AssetCategoryCardConfig[];
  assetForm: AssetFormState;
  setAssetForm: React.Dispatch<React.SetStateAction<AssetFormState>>;
  branches: Branch[];
  conditions: AssetConditionItem[];
  existingCondition?: string;
  existingSite?: string;
  workSites?: Array<{ id: string; name: string; branch_id: string | null }>;
  activeBranchName?: string | null;
  onRefreshSites?: () => void;
  refreshingSites: boolean;
}

export const AssetModalFormFields: React.FC<AssetModalFormFieldsProps> = ({
  categories,
  assetForm,
  setAssetForm,
  branches,
  conditions,
  existingCondition,
  existingSite,
  workSites = [],
  activeBranchName,
  onRefreshSites,
  refreshingSites,
}) => {
  const $ui = useAppUiText();
  const selectedBranchId = assetForm.branch_id || (activeBranchName ? branches.find((b) => b.name === activeBranchName)?.id : branches[0]?.id) || "";
  const availableSites = workSites.filter((s) => s.branch_id === selectedBranchId);

  return (
    <div className="asset-form-fields">
      {/* 1. Asset Category */}
      <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
        <label htmlFor="asset-category" className="text-xs font-medium text-foreground sm:text-right pr-1">{$ui("Asset Category")}<span aria-hidden="true" className="text-red-500">*</span>
        </label>
        <div>
          <select id="asset-category"
            required
            value={assetForm.category || assetForm.type || ""}
            onChange={(e) => {
              const val = e.target.value;
              setAssetForm((prev) => ({
                ...prev,
                category: val,
                type: val,
              }));
            }}
            className="w-full px-3 py-1.5 rounded border border-input text-xs text-foreground bg-white focus:outline-none focus:border-primary cursor-pointer transition-colors"
          >
            <option value="">{$ui("Select")}</option>
            {[...new Set([...categories.filter(category => category.status !== "Inactive").map(category => category.name), assetForm.category].filter(Boolean))].map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 2. Name */}
      <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
        <label htmlFor="asset-name" className="text-xs font-medium text-foreground sm:text-right pr-1">{$ui("Name")}<span aria-hidden="true" className="text-red-500">*</span>
        </label>
        <div>
          <input id="asset-name"
            type="text"
            required
            value={assetForm.name}
            onChange={(e) => setAssetForm((prev) => ({ ...prev, name: e.target.value }))}
            placeholder={$ui("Name")}
            className="w-full px-3 py-1.5 rounded border border-input text-xs text-foreground placeholder-gray-400 focus:outline-none focus:border-primary bg-white transition-colors"
          />
        </div>
      </div>

      {/* 3. Purchase Date */}
      <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
        <label htmlFor="asset-purchase-date" className="text-xs font-medium text-foreground sm:text-right pr-1">{$ui("Purchase Date")}
        </label>
        <div className="relative">
          <input id="asset-purchase-date"
            type="date"
            value={assetForm.purchase_date || ""}
            onChange={(e) => setAssetForm((prev) => ({ ...prev, purchase_date: e.target.value }))}
            placeholder={getCurrentIsoDatePlaceholder()}
            className="w-full px-3 py-1.5 rounded border border-input text-xs text-foreground focus:outline-none focus:border-primary bg-white transition-colors"
          />
        </div>
      </div>

      {/* 4. Description */}
      <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-start gap-4">
        <label htmlFor="asset-description" className="text-xs font-medium text-foreground sm:text-right pr-1 pt-1.5">{$ui("Description")}</label>
        <div>
          <textarea id="asset-description"
            rows={3}
            value={assetForm.description || ""}
            onChange={(e) => setAssetForm((prev) => ({ ...prev, description: e.target.value }))}
            placeholder={$ui("Description")}
            className="w-full px-3 py-1.5 rounded border border-input text-xs text-foreground placeholder-gray-400 focus:outline-none focus:border-primary bg-white resize-y transition-colors"
          />
        </div>
      </div>

      {/* 5. Condition */}
      <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
        <label htmlFor="asset-condition" className="text-xs font-medium text-foreground sm:text-right pr-1">{$ui("Condition")}<span aria-hidden="true" className="text-red-500">*</span>
        </label>
        <div>
          <select id="asset-condition"
            required
            disabled={refreshingSites}
            value={assetForm.condition || ""}
            onChange={(e) => setAssetForm((prev) => ({ ...prev, condition: e.target.value }))}
            className="w-full px-3 py-1.5 rounded border border-input text-xs text-foreground bg-white focus:outline-none focus:border-primary cursor-pointer transition-colors"
          >
            <option value="">{$ui("Select")}</option>
            {existingCondition && !conditions.some(item => item.name === existingCondition) && (
              <option value={existingCondition} disabled>{existingCondition}</option>
            )}
            {conditions.map((cond) => (
              <option key={cond.id} value={cond.name}>
                {cond.name}
              </option>
            ))}
          </select>
          {!refreshingSites && conditions.length === 0 && (
            <p className="mt-1 text-xs text-muted-foreground">{$ui("No active conditions. Add a condition in Asset Inventory settings.")}</p>
          )}
        </div>
      </div>

      {/* 6. Price */}
      <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
        <label htmlFor="asset-price" className="text-xs font-medium text-foreground sm:text-right pr-1">{$ui("Price")}</label>
        <div className="flex rounded border border-input bg-white overflow-hidden focus-within:border-[#3498db] transition-colors">
          <span className="px-3 py-1.5 bg-muted text-foreground font-medium text-xs uppercase border-r border-input select-none flex items-center">
            USD
          </span>
          <input id="asset-price"
            type="number"
            min="0"
            step="0.01"
            value={assetForm.price ?? 0}
            onChange={(e) => setAssetForm((prev) => ({ ...prev, price: e.target.value }))}
            placeholder="0"
            className="flex-1 px-3 py-1.5 text-xs text-foreground placeholder-gray-400 focus:outline-none bg-white"
          />
        </div>
      </div>

      {/* 7. Business Unit (BU) Selector */}
      {branches.length > 0 && (
        <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
          <label htmlFor="asset-branch" className="text-xs font-medium text-foreground sm:text-right pr-1">{$ui("Business Unit")}<span aria-hidden="true" className="text-red-500">*</span>
          </label>
          <div>
            <select id="asset-branch"
              required
              value={selectedBranchId}
              onChange={(e) => {
                const bId = e.target.value;
                setAssetForm((prev) => ({
                  ...prev,
                  branch_id: bId,
                  site: "",
                  condition: "",
                  employee_id: "",
                  status: prev.employee_id ? "inventory" : prev.status,
                }));
              }}
              className="w-full px-3 py-1.5 rounded border border-input text-xs text-foreground bg-white focus:outline-none focus:border-primary cursor-pointer transition-colors"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* 8. Site / Location inside the selected BU with Refresh Button */}
      <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
        <label htmlFor="asset-site" className="text-xs font-medium text-foreground sm:text-right pr-1">{$ui("Site")}<span aria-hidden="true" className="text-red-500">*</span>
        </label>
        <div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <select id="asset-site"
                required
                disabled={refreshingSites}
                value={assetForm.site || ""}
                onChange={(e) => {
                  const val = e.target.value;
                  setAssetForm((prev) => ({
                    ...prev,
                    site: val,
                  }));
                }}
                className="w-full px-3 py-1.5 pr-8 rounded border border-input text-xs text-foreground bg-white focus:outline-none focus:border-primary cursor-pointer transition-colors"
              >
                <option value="">{$ui("Select Site Location")}</option>
                {existingSite && !availableSites.some(site => site.name === existingSite) && (
                  <option value={existingSite} disabled>{existingSite}</option>
                )}
                {availableSites.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                ))}
              </select>

              <button
                type="button"
                onClick={onRefreshSites}
                disabled={refreshingSites}
                title={$ui("Refresh Sites")}
                aria-label={$ui("Refresh Sites")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary p-1 cursor-pointer transition-colors"
              >
                <i className={`ri-refresh-line text-xs ${refreshingSites ? "animate-spin text-primary" : ""}`} />
              </button>
            </div>
          </div>
          {!refreshingSites && availableSites.length === 0 && (
            <p className="mt-1 text-xs text-muted-foreground">{$ui("No sites configured for this business unit.")}</p>
          )}
        </div>
      </div>
    </div>
  );
};

