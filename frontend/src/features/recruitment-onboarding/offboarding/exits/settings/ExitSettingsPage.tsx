import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as arrayUiText } from "@/i18n/ui-text";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useExitPermission } from "../hooks/useExitPermission";
import { useExitSettings } from "./useExitSettings";
import { ExitSettingsHeader } from "./ExitSettingsHeader";
import { ExitSettingsTabs } from "./ExitSettingsTabs";
import { ExitSettingFilterBar } from "./ExitSettingFilterBar";
import { ExitTypeTable } from "./ExitTypeTable";
import { ExitReasonTypeTable } from "./ExitReasonTypeTable";
import { ExitTypeModal } from "./ExitTypeModal";
import { ExitReasonTypeModal } from "./ExitReasonTypeModal";
import type { ExitTypeSetting, ExitReasonTypeSetting, ExitStatusTypeSetting } from "./types";

export default function ExitSettingsPage() {
  const $ui = useAppUiText();
  const { canManageExitSettings } = useExitPermission();

  const {
    activeTab,
    setActiveTab,
    loading,
    saving,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    filteredExitTypes,
    filteredReasonTypes,
    statusTypes,
    saveStatusTypes,
    savingStatusTypes,
    saveExitType,
    toggleExitTypeStatus,
    deleteExitType,
    saveReasonType,
    toggleReasonTypeStatus,
    deleteReasonType,
  } = useExitSettings();

  const [showTypeModal, setShowTypeModal] = useState(false);
  const [editingType, setEditingType] = useState<ExitTypeSetting | null>(null);

  const [showReasonModal, setShowReasonModal] = useState(false);
  const [editingReason, setEditingReason] = useState<ExitReasonTypeSetting | null>(null);
  const [statusTypeError, setStatusTypeError] = useState("");
  const [editingStatusType, setEditingStatusType] = useState<ExitStatusTypeSetting | null>(null);
  const [statusTypeName, setStatusTypeName] = useState("");
  const [statusTypeColor, setStatusTypeColor] = useState("#f59e0b");
  const statusColorOptions = ["#f59e0b", "#ef4444", "#dc2626", "#7f1d1d", "#f97316", "#eab308", "#22c55e", "#0ea5e9", "#2563eb", "#7c3aed", "#64748b"];

  const handleOpenAdd = useCallback(() => {
    if (activeTab === "exit-type") {
      setEditingType(null);
      setShowTypeModal(true);
    } else if (activeTab === "reason-type") {
      setEditingReason(null);
      setShowReasonModal(true);
    } else {
      setStatusTypeError("");
      setEditingStatusType(null);
      setStatusTypeName("");
      setStatusTypeColor("#f59e0b");
      setShowTypeModal(true);
    }
  }, [activeTab]);

  const handleEditType = useCallback((item: ExitTypeSetting) => {
    setEditingType(item);
    setShowTypeModal(true);
  }, []);

  const handleEditReason = useCallback((item: ExitReasonTypeSetting) => {
    setEditingReason(item);
    setShowReasonModal(true);
  }, []);

  if (!canManageExitSettings) {
    return (
      <div className="min-h-screen bg-white p-6 flex items-center justify-center">
        <div className="max-w-md w-full bg-white border border-border rounded-2xl p-6 text-center shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mx-auto mb-3">
            <i className="ri-shield-keyhole-line text-2xl" />
          </div>
          <h2 className="text-base font-bold text-foreground mb-1">{$ui("Access Restricted")}</h2>
          <p className="text-xs text-muted-foreground mb-4">{$ui("Only BU CEO admin and SuperAdmin can view Exit Settings.")}</p>
          <Link
            to="/exit"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-xl hover:bg-[#1f3166] transition-colors"
          >
            <i className="ri-arrow-left-s-line text-sm" />{$ui("Back to Exit Management")}</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 p-3 sm:p-4 lg:p-5 font-sans">
      <ExitSettingsHeader />

      <ExitSettingsTabs
        activeTab={activeTab}
        onChangeTab={setActiveTab}
      />

      <div className="bg-white border border-border rounded-xl shadow-2xs p-4 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#0284c7]">
            {activeTab === "exit-type" ? $ui("EXIT TYPE INFO") : activeTab === "reason-type" ? $ui("REASON TYPE INFO") : $ui("STATUS TYPE INFO")}
          </h2>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-sky-400 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-slate-800 text-xs font-semibold rounded transition-colors cursor-pointer"
          >
            <i className="ri-add-circle-line text-xs" />
            <span>{activeTab === "exit-type" ? $ui("Add Exit Type") : activeTab === "reason-type" ? $ui("Add Reason Type") : $ui("Add Status Type")}</span>
          </button>
        </div>

        <ExitSettingFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
        />

        {activeTab === "status-type" ? (
          <div className="overflow-x-auto"><table className="w-full text-left border-collapse"><thead><tr className="border-b text-[11px] font-bold text-muted-foreground"><th className="py-3 px-3 w-16">{$ui("No.")}</th><th className="py-3 px-3">{$ui("Name")}</th><th className="py-3 px-3">{$ui("Color")}</th><th className="py-3 px-3">{$ui("Status")}</th><th className="py-3 px-3 text-right">{$ui("Action")}</th></tr></thead><tbody className="divide-y text-xs">{statusTypes.filter((item) => statusFilter === "all" || item.status === statusFilter).filter((item) => item.name.toLowerCase().includes(searchQuery.trim().toLowerCase())).map((item, index) => <tr key={item.name}><td className="py-3 px-3">{index + 1}</td><td className="py-3 px-3">{item.name}</td><td className="py-3 px-3"><span className="inline-flex items-center gap-2"><span className="h-4 w-4 rounded-full border border-black/10" style={{ backgroundColor: item.color }} />{item.color}</span></td><td className="py-3 px-3 capitalize">{item.status}</td><td className="py-3 px-3 text-right"><button type="button" disabled={savingStatusTypes} onClick={() => { setEditingStatusType(item); setStatusTypeName(item.name); setStatusTypeColor(item.color); setStatusTypeError(""); setShowTypeModal(true); }} className="mr-3 text-sky-700 hover:underline disabled:opacity-50">{$ui("Edit")}</button><button type="button" disabled={savingStatusTypes} onClick={() => void saveStatusTypes(statusTypes.map((entry) => entry.name === item.name ? { ...entry, status: entry.status === "active" ? "inactive" : "active" } : entry))} className="mr-3 text-sky-700 hover:underline disabled:opacity-50">{item.status === "active" ? $ui("Deactivate") : $ui("Activate")}</button><button type="button" disabled={savingStatusTypes} onClick={async () => { if (await confirmAction(appUiText("Delete status type “{{value0}}”?", { value0: (item.name) }))) void saveStatusTypes(statusTypes.filter((entry) => entry.name !== item.name)); }} className="text-red-600 hover:underline disabled:opacity-50">{$ui("Delete")}</button></td></tr>)}</tbody></table></div>
        ) : activeTab === "exit-type" ? (
          <ExitTypeTable
            items={filteredExitTypes}
            loading={loading}
            onEdit={handleEditType}
            onToggleStatus={toggleExitTypeStatus}
            onDelete={deleteExitType}
          />
        ) : (
          <ExitReasonTypeTable
            items={filteredReasonTypes}
            loading={loading}
            onEdit={handleEditReason}
            onToggleStatus={toggleReasonTypeStatus}
            onDelete={deleteReasonType}
          />
        )}
      </div>

      <ExitTypeModal
        isOpen={showTypeModal && activeTab === "exit-type"}
        onClose={() => {
          setShowTypeModal(false);
          setEditingType(null);
        }}
        editing={editingType}
        saving={saving}
        onSave={saveExitType}
      />

      {activeTab === "status-type" && showTypeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><form className="w-full max-w-md space-y-4 rounded-xl border border-border bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900" onSubmit={async (event) => { event.preventDefault(); const name = statusTypeName.trim(); if (!name) return; if (statusTypes.some((item) => item.name.toLowerCase() === name.toLowerCase() && item.name !== editingStatusType?.name)) { setStatusTypeError("A status type with this name already exists."); return; } setStatusTypeError(""); const next = editingStatusType ? statusTypes.map((item) => item.name === editingStatusType.name ? { ...item, name, color: statusTypeColor } : item) : [...statusTypes, { name, status: "active" as const, color: statusTypeColor }]; const saved = await saveStatusTypes(next); if (saved) { setShowTypeModal(false); setEditingStatusType(null); } else setStatusTypeError("Could not save this status type. Please try again."); }}><h3 className="text-base font-semibold">{editingStatusType ? $ui("Edit Status Type") : $ui("Add Status Type")}</h3><label className="block space-y-1.5 text-sm font-medium">{$ui("Status Type Name")}{" "}<span className="text-red-500">*</span><input required value={statusTypeName} onChange={(event) => { setStatusTypeName(event.target.value); setStatusTypeError(""); }} placeholder={$ui("e.g. Suspended, Deactivated, Exited, Blacklisted")} className="w-full rounded-md border border-input px-3 py-2 text-sm font-normal dark:border-slate-600 dark:bg-slate-800" /></label><div className="space-y-2"><label className="block text-sm font-medium">{$ui("Status Color")}</label><div className="flex flex-wrap items-center gap-2">{statusColorOptions.map((color) => <button key={arrayUiText(color)} type="button" aria-label={$ui("Choose {{value0}}", { value0: (color) })} aria-pressed={statusTypeColor === color} onClick={() => setStatusTypeColor(color)} className={`h-7 w-7 rounded-full border-2 ${statusTypeColor === color ? "border-slate-900 ring-2 ring-slate-300 dark:border-white" : "border-white shadow"}`} style={{ backgroundColor: color }} />)}<label className="ml-1 flex cursor-pointer items-center gap-2 text-xs text-foreground">{$ui("Custom:")}{" "}<input aria-label={$ui("Custom status color")} type="color" value={statusTypeColor} onChange={(event) => setStatusTypeColor(event.target.value)} className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0" /></label></div><div className="text-xs text-muted-foreground">{statusTypeColor}</div></div><div className="flex items-center gap-3 rounded-md border border-border p-3 dark:border-slate-700"><span className="text-xs text-muted-foreground">{$ui("Preview:")}</span><span className="rounded-full px-2.5 py-1 text-xs font-semibold" style={{ color: statusTypeColor, backgroundColor: `${statusTypeColor}20` }}>{statusTypeName.trim() || $ui("Status")}</span></div>{statusTypeError && <p className="text-xs text-red-600">{statusTypeError}</p>}<div className="flex justify-end gap-2 pt-1"><button type="button" onClick={() => { setShowTypeModal(false); setStatusTypeError(""); setEditingStatusType(null); }} className="rounded-md border border-input px-3 py-2 text-sm dark:border-slate-600">{$ui("Cancel")}</button><button type="submit" disabled={savingStatusTypes} className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50">{savingStatusTypes ? $ui("Saving...") : $ui("Save Status")}</button></div></form></div>
      )}

      <ExitReasonTypeModal
        isOpen={showReasonModal}
        onClose={() => {
          setShowReasonModal(false);
          setEditingReason(null);
        }}
        editing={editingReason}
        saving={saving}
        onSave={saveReasonType}
      />
    </div>
  );
}
