import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "@/components/Toast";
import { reverseGeocode } from "@/features/organization/branches/utils/reverseGeocode";
import type { ClockLocation } from "../types";
import type { ClockLocationFormState } from "./clockLocationFormState";

interface ClockLocationFormProps {
  branches: { id: string; name: string }[];
  editingLocation: ClockLocation | null;
  form: ClockLocationFormState;
  saving: boolean;
  onClose: () => void;
  onChange: (form: ClockLocationFormState) => void;
  onSubmit: (event: FormEvent) => void;
}

const inputClassName = "w-full px-3 py-2 border border-border rounded-lg bg-muted dark:text-white focus:outline-none";

export function ClockLocationForm({ branches, editingLocation, form, saving, onClose, onChange, onSubmit }: ClockLocationFormProps) {
  const $ui = useAppUiText();
  const updateField = (field: keyof ClockLocationFormState, value: string) => onChange({ ...form, [field]: value });
  const [locating, setLocating] = useState(false);
  // Finding the address takes a moment, so merge into whatever has been typed by then.
  const latestForm = useRef(form);
  latestForm.current = form;

  function captureGps() {
    if (!navigator.geolocation) {
      toast.warning($ui("Geolocation not supported"));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const latitude = coords.latitude.toFixed(6);
        const longitude = coords.longitude.toFixed(6);
        const found = await reverseGeocode(latitude, longitude);
        const current = latestForm.current;
        onChange({ ...current, latitude, longitude, address: found?.address || current.address, city: found?.city || current.city });
        setLocating(false);
      },
      () => {
        setLocating(false);
        toast.warning($ui("Could not get your location"));
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <form onSubmit={onSubmit} className="p-5 space-y-3.5 text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label={$ui("Location Name *")}><input type="text" required value={form.name} onChange={(event) => updateField("name", event.target.value)} placeholder={$ui("e.g. Main Entrance Gate")} className={`${inputClassName} focus:border-primary`} /></FormField>
        <FormField label={$ui("Assigned BU *")}><select value={form.branch_id} onChange={(event) => updateField("branch_id", event.target.value)} className={`${inputClassName} focus:border-primary cursor-pointer`}>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></FormField>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label={$ui("Site Type")}><select value={form.site_type} onChange={(event) => updateField("site_type", event.target.value)} className={`${inputClassName} cursor-pointer`}><option value="Office">{$ui("Office")}</option><option value="Store">{$ui("Store / Branch")}</option><option value="Warehouse">{$ui("Warehouse")}</option><option value="Factory">{$ui("Factory")}</option></select></FormField>
        <FormField label={$ui("Status")}><select value={form.status} onChange={(event) => updateField("status", event.target.value)} className={`${inputClassName} cursor-pointer`}><option value="active">{$ui("Active")}</option><option value="disabled">{$ui("Inactive")}</option></select></FormField>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <FormField label={$ui("Street Address")} className="sm:col-span-2"><input type="text" value={form.address} onChange={(event) => updateField("address", event.target.value)} placeholder={$ui("e.g. Russian Blvd, Sangkat Teuk Thla")} className={inputClassName} /></FormField>
        <FormField label={$ui("City / Province")}><input type="text" value={form.city} onChange={(event) => updateField("city", event.target.value)} placeholder={$ui("Phnom Penh")} className={inputClassName} /></FormField>
      </div>
      <button type="button" onClick={captureGps} disabled={locating} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1976D2] hover:underline cursor-pointer disabled:opacity-50">
        <i className="ri-map-pin-line" aria-hidden="true" />{locating ? $ui("Capturing...") : $ui("Capture GPS")}
      </button>
      <GeofenceFields form={form} onChange={updateField} />
      <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
        <button type="button" onClick={onClose} className="px-4 py-2 border border-border text-foreground rounded-lg hover:bg-accent transition-colors cursor-pointer">{$ui("Cancel")}</button>
        <button type="submit" disabled={saving} className="px-5 py-2 bg-[#1976D2] hover:bg-[#1565C0] text-white font-semibold rounded-lg shadow-sm transition-colors cursor-pointer disabled:opacity-50">{saving ? $ui("Saving...") : editingLocation ? $ui("Save Changes") : $ui("Create Location")}</button>
      </div>
    </form>
  );
}

function FormField({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const $ui = useAppUiText();
  return <div className={className}><label className="block text-[11px] font-semibold text-foreground mb-1">{$ui(label)}</label>{children}</div>;
}

function GeofenceFields({ form, onChange }: { form: ClockLocationFormState; onChange: (field: keyof ClockLocationFormState, value: string) => void }) {
  const $ui = useAppUiText();
  const fields = [["latitude", "Latitude", "e.g. 11.5564", "text"], ["longitude", "Longitude", "e.g. 104.9282", "text"], ["geofence_radius_m", "Radius (m)", "100", "number"]] as const;
  return <div className="p-3 bg-muted rounded-xl border border-border space-y-2"><div className="flex items-center justify-between"><span className="text-[11px] font-semibold text-foreground flex items-center gap-1"><i className="ri-radar-line text-[#1976D2]" />{" "}{$ui("Geofence & GPS Setup")}</span><span className="text-[10px] text-muted-foreground">{$ui("Optional for Mobile Punch")}</span></div><div className="grid grid-cols-3 gap-2">{fields.map(([field, label, placeholder, type]) => <div key={field}><label className="block text-[10px] text-muted-foreground mb-0.5">{$ui(label)}</label><input type={type} value={form[field]} onChange={(event) => onChange(field, event.target.value)} placeholder={$ui(placeholder)} className="w-full px-2 py-1.5 border border-border rounded text-xs bg-white font-mono" /></div>)}</div></div>;
}
