import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { confirmAction } from "@/shared/components/ui/confirmation";
import { organizationMutation } from "@/features/organization/branches/services/organizationApi";
import { reverseGeocode } from "@/lib/geocode";
import { toast } from "@/components/Toast";
import {
  CLOCK_IN_TYPES, formFrom, formPayload, formPosition, validateForm,
  type ClockLocationItem, type FormErrors, type LocationForm,
} from "./model";
import { LocationMap } from "./LocationMap";

const SITE_TYPES = ["Office", "Store", "Warehouse", "Factory"];
const control = "h-11 w-full rounded-lg border border-border bg-muted px-3 text-sm";

function Field({ label, error, required, className, children }: Readonly<{ label: string; error?: string; required?: boolean; className?: string; children: ReactNode }>) {
  const $ui = useAppUiText();
  return (
    <label className={`block text-sm ${className ?? ""}`}>
      <span className="mb-1 block font-medium">{$ui(label)}{required && <span className="text-red-600"> *</span>}</span>
      {children}
      {error && <span role="alert" className="mt-1 block text-xs text-red-600">{$ui(error)}</span>}
    </label>
  );
}

interface Props {
  location: ClockLocationItem | null;
  branchId: string;
  branches: { id: string; name: string }[];
  locations: ClockLocationItem[];
  onClose: () => void;
  onSaved: () => void;
}

export function LocationFormDialog({ location, branchId, branches, locations, onClose, onSaved }: Readonly<Props>) {
  const $ui = useAppUiText();
  const [initial] = useState(() => formFrom(location, branchId || branches[0]?.id || ""));
  const [form, setForm] = useState<LocationForm>(initial);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState("");
  const [locating, setLocating] = useState(false);
  const [gpsNote, setGpsNote] = useState("");
  // State updates too late to stop a double click.
  const inFlight = useRef(false);
  const errors: FormErrors = submitted ? validateForm(form, locations, location) : {};
  const position = formPosition(form);
  const set = (field: keyof LocationForm, value: string) => setForm((current) => ({ ...current, [field]: value }));
  const phone = form.clock_in_type === "phone";
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  async function close() {
    if (saving) return;
    if (dirty && !await confirmAction($ui("Close without saving your changes?"))) return;
    onClose();
  }

  function capture() {
    if (!navigator.geolocation) return setGpsNote($ui("This browser cannot read your location. Type the coordinates instead."));
    setLocating(true);
    setGpsNote("");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const latitude = coords.latitude.toFixed(6);
        const longitude = coords.longitude.toFixed(6);
        const accuracy = Math.round(coords.accuracy);
        setForm((current) => ({ ...current, latitude, longitude }));
        let note = $ui("Accurate to about {{value0}} m", { value0: accuracy });
        if (accuracy > Number(form.radius)) note += `. ${$ui("This is wider than the radius. Capture again with a phone at the location.")}`;
        setGpsNote(note);
        setLocating(false);
        // The address is a convenience; the coordinates are kept if the lookup fails.
        const found = await reverseGeocode(coords.latitude, coords.longitude).catch(() => null);
        // Fill only what is still empty, so typed text is kept.
        setForm((current) => ({ ...current, address: current.address || found?.formattedAddress || "", city: current.city || found?.city || "" }));
      },
      (error) => {
        setLocating(false);
        if (error.code === error.PERMISSION_DENIED) setGpsNote($ui("Location permission was denied. Type the coordinates instead."));
        else if (error.code === error.TIMEOUT) setGpsNote($ui("Finding your location took too long. Try again or type the coordinates."));
        else setGpsNote($ui("Your location is not available. Type the coordinates instead."));
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  async function turnOffConfirmed() {
    if (!location || location.status === "disabled" || form.status !== "disabled") return true;
    const names = location.employees.slice(0, 10).map((employee) => employee.name).join(", ");
    const warning = location.employees.length
      ? $ui("{{value0}} employees will have no other clock location: {{value1}}", { value0: location.employees.length, value1: names })
      : $ui("New clock-ins at this location will be rejected.");
    return confirmAction(`${$ui("Turn off this location?")} ${warning}`);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setFailure("");
    if (inFlight.current || Object.keys(validateForm(form, locations, location)).length) return;
    inFlight.current = true;
    try {
      if (!await turnOffConfirmed()) return;
      setSaving(true);
      const payload = formPayload(form);
      if (location) await organizationMutation("put", `/organization/work-sites/${location.id}`, payload);
      else await organizationMutation("post", "/organization/work-sites", payload);
      toast($ui("Success"), $ui(location ? "Clock location saved" : "Clock location created"), "success");
      onSaved();
    } catch (error) {
      // Everything typed stays in the form.
      setFailure(error instanceof Error ? error.message : $ui("Failed to save location"));
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) void close(); }}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto" onInteractOutside={(event) => event.preventDefault()}>
        <DialogTitle>{$ui(location ? "Edit Clock Location" : "Add New Clock Location")}</DialogTitle>
        <DialogDescription>{$ui("Set where employees can clock in and how")}</DialogDescription>
        <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Location Name" required error={errors.name}>
              <input className={control} value={form.name} placeholder={$ui("e.g. Main Entrance Gate")} onChange={(event) => set("name", event.target.value)} />
            </Field>
            <Field label="Assigned BU" required error={errors.branch_id}>
              {/* An existing site cannot move to another BU. */}
              <select className={control} value={form.branch_id} disabled={Boolean(location)} onChange={(event) => set("branch_id", event.target.value)}>
                {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
              </select>
            </Field>
          </div>
          <fieldset>
            <legend className="mb-1 text-sm font-medium">{$ui("Clock in with")}<span className="text-red-600"> *</span></legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {CLOCK_IN_TYPES.map(([value, label, icon]) => (
                <button key={value} type="button" aria-pressed={form.clock_in_type === value} onClick={() => set("clock_in_type", value)}
                  className={`h-12 rounded-lg border-2 text-sm font-semibold ${form.clock_in_type === value ? "border-primary bg-primary/10 text-primary" : "border-border"}`}>
                  <i className={`${icon} mr-2`} aria-hidden="true" />{$ui(label)}
                </button>
              ))}
            </div>
            {errors.clock_in_type && <span role="alert" className="mt-1 block text-xs text-red-600">{$ui(errors.clock_in_type)}</span>}
            {(form.clock_in_type === "face" || form.clock_in_type === "fingerprint") && (
              <p className="mt-1 text-xs text-muted-foreground">{$ui("After saving, connect the machine in Devices.")}</p>
            )}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Site Type">
              <select className={control} value={form.site_type} onChange={(event) => set("site_type", event.target.value)}>
                {[...new Set([...SITE_TYPES, form.site_type])].map((type) => <option key={type} value={type}>{$ui(type)}</option>)}
              </select>
            </Field>
            <Field label="Status">
              <select className={control} value={form.status} onChange={(event) => set("status", event.target.value)}>
                <option value="active">{$ui("Active")}</option>
                <option value="disabled">{$ui("Inactive")}</option>
              </select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Street Address" className="sm:col-span-2">
              <input className={control} value={form.address} placeholder={$ui("e.g. Russian Blvd, Sangkat Teuk Thla")} onChange={(event) => set("address", event.target.value)} />
            </Field>
            <Field label="City / Province">
              <input className={control} value={form.city} onChange={(event) => set("city", event.target.value)} />
            </Field>
          </div>
          <div className="space-y-3 rounded-xl border border-border bg-muted/50 p-3">
            <div className="flex items-center justify-between text-sm">
              <strong>{$ui("Geofence & GPS Setup")}</strong>
              <span className="text-xs text-muted-foreground">{$ui(phone ? "Required for Phone (GPS)" : "Optional")}</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Latitude" error={errors.latitude}>
                <input className={control} type="number" step="any" value={form.latitude} placeholder="11.5564" onChange={(event) => set("latitude", event.target.value)} />
              </Field>
              <Field label="Longitude" error={errors.longitude}>
                <input className={control} type="number" step="any" value={form.longitude} placeholder="104.9282" onChange={(event) => set("longitude", event.target.value)} />
              </Field>
              <Field label="Radius (m)" error={errors.radius}>
                <input className={control} type="number" min={20} max={1000} value={form.radius} onChange={(event) => set("radius", event.target.value)} />
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={capture} disabled={locating} className="h-11 rounded-lg border border-primary px-4 text-sm font-semibold text-primary disabled:opacity-50">
                {$ui(locating ? "Capturing..." : "Capture GPS")}
              </button>
              <span role="status" className="text-xs text-muted-foreground">{gpsNote || $ui("Stand at the location, then use the position of this device.")}</span>
            </div>
            {position && (
              <LocationMap latitude={position.latitude} longitude={position.longitude} radius={Number(form.radius) || 100}
                onMove={(latitude, longitude) => setForm((current) => ({ ...current, latitude: latitude.toFixed(6), longitude: longitude.toFixed(6) }))} />
            )}
          </div>
          {failure && <p role="alert" className="text-sm text-red-600">{$ui(failure)}</p>}
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <button type="button" onClick={() => void close()} className="h-11 rounded-lg border border-border px-5 text-sm font-semibold">{$ui("Cancel")}</button>
            <button type="submit" disabled={saving} className="h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {$ui(saving ? "Saving..." : location ? "Save changes" : "Create Location")}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
