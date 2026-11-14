import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useEmployeePermission } from "../hooks/useEmployeePermission";
import { useEmployeeSettings } from "./useEmployeeSettings";
import { useEmployeeRateItems } from "./useEmployeeRateItems";
import { GeneralSettingTab } from "./tabs/GeneralSettingTab";
import { EmployeeFieldsTab } from "./tabs/EmployeeFieldsTab";
import { RateItemsTab } from "./tabs/RateItemsTab";
import type { EmployeeSettingTab } from "./types";

export default function EmployeeSettingsPage() {
  const $ui = useAppUiText();
  const navigate = useNavigate();
  const { canManageEmployeeSettings } = useEmployeePermission();
  const [activeTab, setActiveTab] = useState<EmployeeSettingTab>("employee-setting");

  const {
    settings,
    loading: loadingSettings,
    saving: savingSettings,
    handleChange,
    applySettings,
  } = useEmployeeSettings();

  const {
    rateItems,
    loading: loadingRateItems,
    saving: savingRateItems,
    saveRateItem,
    toggleStatus: toggleRateItemStatus,
    deleteRateItem,
  } = useEmployeeRateItems();

  if (!canManageEmployeeSettings) {
    return (
      <div className="p-8 max-w-4xl mx-auto text-center py-24 space-y-4 font-sans">
        <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto text-3xl">
          <i className="ri-shield-cross-line" />
        </div>
        <h2 className="text-xl font-bold text-foreground">{$ui("Access Restricted")}</h2>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">{$ui("You do not have permission to configure employee settings. Please contact your SuperAdmin or BU CEO.")}</p>
        <button
          onClick={() => navigate("/employees")}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-xl cursor-pointer"
        >
          <i className="ri-arrow-left-line" />{$ui("Back to Employment")}</button>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-4 font-sans">
      {/* Header matching ERP design */}
      <div className="flex items-center justify-between pb-1">
        <h1 className="text-xl font-normal text-foreground tracking-tight">{$ui("Employee Setting")}</h1>
        <Link
          to="/employees"
          className="flex items-center gap-1.5 px-3 py-1 bg-slate-200/80 hover:bg-slate-300 text-foreground text-xs font-medium rounded transition-colors shadow-2xs"
        >
          <i className="ri-arrow-left-line text-xs" />
          <span>{$ui("Back")}</span>
        </Link>
      </div>

      {/* Tabs */}
      <div className="border-b border-border">
        <nav className="flex space-x-6 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab("employee-setting")}
            className={`pb-2.5 font-medium transition-all cursor-pointer ${
              activeTab === "employee-setting"
                ? "border-b-2 border-[#1976D2] text-foreground font-semibold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >{$ui("Employee Setting")}</button>
          <button
            type="button"
            onClick={() => setActiveTab("employee-field")}
            className={`pb-2.5 font-medium transition-all cursor-pointer ${
              activeTab === "employee-field"
                ? "border-b-2 border-[#1976D2] text-foreground font-semibold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >{$ui("Employee Field")}</button>
          <button
            type="button"
            onClick={() => setActiveTab("rate-item")}
            className={`pb-2.5 font-medium transition-all cursor-pointer ${
              activeTab === "rate-item"
                ? "border-b-2 border-[#1976D2] text-foreground font-semibold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >{$ui("Rate Item")}</button>
        </nav>
      </div>

      {/* Content */}
      <div className="bg-white rounded-lg border border-border p-6 sm:p-8">
        {activeTab === "employee-setting" && (
          loadingSettings ? (
            <div className="py-20 text-center text-xs text-muted-foreground">
              <div className="w-6 h-6 border-2 border-[#1976D2] border-t-transparent rounded-full animate-spin mx-auto mb-2" />{$ui("Loading settings...")}</div>
          ) : (
            <GeneralSettingTab
              settings={settings}
              onChange={handleChange}
              onApply={applySettings}
              saving={savingSettings}
            />
          )
        )}

        {activeTab === "employee-field" && (
          <EmployeeFieldsTab />
        )}

        {activeTab === "rate-item" && (
          <RateItemsTab
            rateItems={rateItems}
            loading={loadingRateItems}
            saving={savingRateItems}
            onSave={saveRateItem}
            onToggleStatus={toggleRateItemStatus}
            onDelete={deleteRateItem}
          />
        )}
      </div>
    </div>
  );
}
