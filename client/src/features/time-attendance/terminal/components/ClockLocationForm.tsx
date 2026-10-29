import type React from "react";
import type { ClockLocation } from "../types";
import type { ClockLocationFormState } from "./clockLocationFormState";

interface ClockLocationFormProps {
  branches: { id: string; name: string }[];
  editingLocation: ClockLocation | null;
  form: ClockLocationFormState;
  saving: boolean;
  onClose: () => void;
  onChange: (form: ClockLocationFormState) => void;
  onSubmit: (event: React.FormEvent) => void;
}

const inputClassName = "w-full px-3 py-2 border border-gray-200 dark:border-slate-700 rounded-lg bg-gray-50 dark:bg-slate-800 dark:text-white focus:outline-none";

export function ClockLocationForm({ branches, editingLocation, form, saving, onClose, onChange, onSubmit }: ClockLocationFormProps) {
  const updateField = (field: keyof ClockLocationFormState, value: string) => onChange({ ...form, [field]: value });

  return (
    <form onSubmit={onSubmit} className="p-5 space-y-3.5 text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label="Location Name *"><input type="text" required value={form.name} onChange={(event) => updateField("name", event.target.value)} placeholder="e.g. Main Entrance Gate" className={`${inputClassName} focus:border-[#253C7D]`} /></FormField>
        <FormField label="Assigned BU *"><select value={form.branch_id} onChange={(event) => updateField("branch_id", event.target.value)} className={`${inputClassName} focus:border-[#253C7D] cursor-pointer`}>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></FormField>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label="Site Type"><select value={form.site_type} onChange={(event) => updateField("site_type", event.target.value)} className={`${inputClassName} cursor-pointer`}><option value="Office">Office</option><option value="Store">Store / Branch</option><option value="Warehouse">Warehouse</option><option value="Factory">Factory</option></select></FormField>
        <FormField label="Status"><select value={form.status} onChange={(event) => updateField("status", event.target.value)} className={`${inputClassName} cursor-pointer`}><option value="active">Active</option><option value="inactive">Inactive</option></select></FormField>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <FormField label="Street Address" className="sm:col-span-2"><input type="text" value={form.address} onChange={(event) => updateField("address", event.target.value)} placeholder="e.g. Russian Blvd, Sangkat Teuk Thla" className={inputClassName} /></FormField>
        <FormField label="City / Province"><input type="text" value={form.city} onChange={(event) => updateField("city", event.target.value)} placeholder="Phnom Penh" className={inputClassName} /></FormField>
      </div>
      <GeofenceFields form={form} onChange={updateField} />
      <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100 dark:border-slate-800">
        <button type="button" onClick={onClose} className="px-4 py-2 border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-400 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">Cancel</button>
        <button type="submit" disabled={saving} className="px-5 py-2 bg-[#1976D2] hover:bg-[#1565C0] text-white font-semibold rounded-lg shadow-sm transition-colors cursor-pointer disabled:opacity-50">{saving ? "Saving..." : editingLocation ? "Save Changes" : "Create Location"}</button>
      </div>
    </form>
  );
}

function FormField({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return <div className={className}><label className="block text-[11px] font-semibold text-gray-700 dark:text-slate-300 mb-1">{label}</label>{children}</div>;
}

function GeofenceFields({ form, onChange }: { form: ClockLocationFormState; onChange: (field: keyof ClockLocationFormState, value: string) => void }) {
  const fields = [["latitude", "Latitude", "e.g. 11.5564", "text"], ["longitude", "Longitude", "e.g. 104.9282", "text"], ["geofence_radius_m", "Radius (m)", "100", "number"]] as const;
  return <div className="p-3 bg-gray-50 dark:bg-slate-800/60 rounded-xl border border-gray-100 dark:border-slate-700 space-y-2"><div className="flex items-center justify-between"><span className="text-[11px] font-semibold text-gray-700 dark:text-slate-300 flex items-center gap-1"><i className="ri-radar-line text-[#1976D2]" /> Geofence &amp; GPS Setup</span><span className="text-[10px] text-gray-400">Optional for Mobile Punch</span></div><div className="grid grid-cols-3 gap-2">{fields.map(([field, label, placeholder, type]) => <div key={field}><label className="block text-[10px] text-gray-500 mb-0.5">{label}</label><input type={type} value={form[field]} onChange={(event) => onChange(field, event.target.value)} placeholder={placeholder} className="w-full px-2 py-1.5 border border-gray-200 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 font-mono" /></div>)}</div></div>;
}
