import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/shared/lib/apiClient";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { confirmAction } from "@/shared/components/ui/confirmation";
import { DeviceScreenGuide, type DeviceServer } from "./DeviceScreenGuide";
import type { BiometricDevice, BiometricDeviceFormState, WorkSite } from "../types";

interface BiometricDeviceModalProps {
  isOpen: boolean;
  assignmentOnly?: boolean;
  editingDevice: BiometricDevice | null;
  sites: WorkSite[];
  branchName?: string;
  branches?: ReadonlyArray<{ id: string; name: string }>;
  defaultBranchId?: string;
  saving: boolean;
  onClose: () => void;
  /** May resolve to the server's error message, which is then shown in the form. */
  onSubmit: (form: BiometricDeviceFormState) => void | Promise<string | void>;
}

type Connection = "cloud" | "local";
type Errors = Partial<Record<"name" | "serial" | "branch" | "ip" | "port" | "form", string>>;

const OTHER = "__other__";
const MAIN_SITE = "__main__";
const control = "h-11 w-full rounded-lg border border-border bg-card px-3 text-sm";

function initialForm(device: BiometricDevice | null, branchId: string, sites: WorkSite[]): BiometricDeviceFormState {
  return {
    branch_id: (device && (sites.find((site) => site.id === device.work_location_id)?.branch_id || device.branch_id)) || branchId,
    device_name: device?.device_name ?? "",
    device_serial: device?.device_serial ?? "",
    device_ip: device?.device_ip ?? "",
    device_port: String(device?.device_port || 4370),
    device_model: device?.device_model ?? "",
    work_location_id: device?.work_location_id ?? "",
  };
}

const isIpv4 = (value: string) => /^((25[0-5]|2[0-4]\d|1?\d?\d)(\.|$)){4}$/.test(value) && !value.endsWith(".");

function validate(form: BiometricDeviceFormState, original: BiometricDeviceFormState, connection: Connection, needsBranch: boolean): Errors {
  const errors: Errors = {};
  if (!form.device_name.trim()) errors.name = "Enter the device name.";
  const serial = form.device_serial.trim();
  if (!serial) errors.serial = "Enter the serial number.";
  else if (serial !== original.device_serial && !/^[A-Za-z0-9-]+$/.test(serial)) errors.serial = "Use letters, numbers and dashes only.";
  if (needsBranch && !form.branch_id) errors.branch = "Select a business unit.";
  if (connection !== "local") return errors;
  const ip = form.device_ip.trim();
  if (!ip || (ip !== original.device_ip && !isIpv4(ip))) errors.ip = "Enter a valid IP address, such as 192.168.1.201.";
  const port = Number(form.device_port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) errors.port = "Enter a port from 1 to 65535.";
  return errors;
}

const fieldOfServerError = (message: string): keyof Errors => {
  if (/serial/i.test(message)) return "serial";
  if (/device name/i.test(message)) return "name";
  return /IP address/i.test(message) ? "ip" : "form";
};

function Field({ label, error, required, hint, className, children }: Readonly<{ label: string; error?: string; required?: boolean; hint?: string; className?: string; children: ReactNode }>) {
  const $ui = useAppUiText();
  return (
    <label className={`block text-sm ${className ?? ""}`}>
      <span className="mb-1 block font-medium">{$ui(label)}{required && <span className="text-red-600"> *</span>}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted-foreground">{$ui(hint)}</span>}
      {error && <span role="alert" className="mt-1 block text-xs text-red-600">{$ui(error)}</span>}
    </label>
  );
}

function useFormOptions(open: boolean) {
  const [options, setOptions] = useState<{ host: string; port: number; models: string[] }>();
  useEffect(() => {
    let current = true;
    if (open) {
      api.get<{ host: string; port: number; models: string[] }>("/terminal/form-options")
        .then((data) => { if (current) setOptions(data); })
        .catch(() => { if (current) setOptions(undefined); });
    }
    return () => { current = false; };
  }, [open]);
  return options;
}

function DeviceForm({ assignmentOnly = false, editingDevice, sites, branchName, branches, defaultBranchId = "", saving, onClose, onSubmit }: Readonly<BiometricDeviceModalProps>) {
  const $ui = useAppUiText();
  const [original] = useState(() => initialForm(editingDevice, defaultBranchId, sites));
  const [form, setForm] = useState(original);
  const originalConnection: Connection = editingDevice?.device_ip ? "local" : "cloud";
  const [connection, setConnection] = useState<Connection>(originalConnection);
  const [otherModel, setOtherModel] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState("");
  const options = useFormOptions(true);
  // State updates too late to stop a double click.
  const inFlight = useRef(false);
  const models = options?.models ?? [];
  const typedModel = otherModel || (Boolean(form.device_model) && !models.includes(form.device_model));
  const errors: Errors = submitted && !assignmentOnly ? validate(form, original, connection, Boolean(branches)) : {};
  if (serverError) errors[fieldOfServerError(serverError)] = serverError;
  const server: DeviceServer | undefined = options;
  const availableSites = branches ? sites.filter((site) => site.branch_id === form.branch_id) : sites;

  const set = (values: Partial<BiometricDeviceFormState>) => {
    setServerError("");
    setForm((current) => ({ ...current, ...values }));
  };

  async function close() {
    if (saving) return;
    const dirty = connection !== originalConnection || JSON.stringify(form) !== JSON.stringify(original);
    if (dirty && !await confirmAction($ui("Close without saving your changes?"))) return;
    onClose();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setServerError("");
    if (inFlight.current || (!assignmentOnly && Object.keys(validate(form, original, connection, Boolean(branches))).length)) return;
    inFlight.current = true;
    try {
      const failure = await onSubmit({ ...form, device_ip: connection === "cloud" ? "" : form.device_ip.trim() });
      if (failure) setServerError(failure);
    } finally {
      inFlight.current = false;
    }
  }

  const title = assignmentOnly ? "Assign BU" : editingDevice ? "Edit Connected Device" : "Connect Device";

  return (
    <Dialog open onOpenChange={(open) => { if (!open) void close(); }}>
      <DialogContent className={`gap-0 rounded-2xl p-0 ${assignmentOnly ? "max-w-lg" : "max-w-5xl"}`} onInteractOutside={(event) => event.preventDefault()}>
        <div className="flex items-center gap-3 border-b border-border p-5 pr-14">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><i className="ri-fingerprint-line text-xl" aria-hidden="true" /></span>
          <div>
            <DialogTitle>{$ui(title)}</DialogTitle>
            <DialogDescription>{assignmentOnly ? editingDevice?.device_name : $ui("Set up a clock-in machine for a business unit")}</DialogDescription>
          </div>
        </div>
        <form onSubmit={(event) => void submit(event)} noValidate>
          <div className={assignmentOnly ? "" : "grid lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]"}>
            <div className="grid content-start gap-4 p-5 sm:grid-cols-2">
              {!assignmentOnly && (
                <>
                  <Field label="Device Name" required error={errors.name}>
                    <input className={control} value={form.device_name} maxLength={160} onChange={(event) => set({ device_name: event.target.value })} />
                  </Field>
                  <Field label="Device Serial (SN)" required error={errors.serial}>
                    <input className={control} value={form.device_serial} maxLength={160} onChange={(event) => set({ device_serial: event.target.value })} />
                  </Field>
                  <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">{$ui("The serial is on the sticker behind the machine, or in its System Info menu.")}</p>
                </>
              )}
              {branches && (
                <Field label="Business Unit" required error={errors.branch}>
                  <Select value={form.branch_id ?? ""} onValueChange={(value) => set({ branch_id: value, work_location_id: "" })}>
                    <SelectTrigger className={control}><SelectValue placeholder={$ui("Select Business Unit")} /></SelectTrigger>
                    <SelectContent>{branches.map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
              )}
              <Field label="Assigned BU Site">
                <Select value={form.work_location_id || MAIN_SITE} onValueChange={(value) => set({ work_location_id: value === MAIN_SITE ? "" : value })}>
                  <SelectTrigger className={control}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={MAIN_SITE}>{branchName || $ui("Main BU Location")}</SelectItem>
                    {availableSites.map((site) => <SelectItem key={site.id} value={site.id}>{site.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              {!assignmentOnly && (
                <>
                  <Field label="Hardware Model / Brand">
                    <Select value={typedModel ? OTHER : form.device_model} onValueChange={(value) => { setOtherModel(value === OTHER); set({ device_model: value === OTHER ? "" : value }); }}>
                      <SelectTrigger className={control}><SelectValue placeholder={$ui("Select model")} /></SelectTrigger>
                      <SelectContent>
                        {models.map((model) => <SelectItem key={model} value={model}>{model}</SelectItem>)}
                        <SelectItem value={OTHER}>{$ui("Other")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  {typedModel && (
                    <Field label="Model name">
                      <input className={control} value={form.device_model} maxLength={160} onChange={(event) => { setOtherModel(true); set({ device_model: event.target.value }); }} />
                    </Field>
                  )}
                  <fieldset className="sm:col-span-2">
                    <legend className="mb-1 text-sm font-medium">{$ui("Connection method")}</legend>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {([["cloud", "Cloud ADMS / Push", "Recommended for devices at any BU or remote site.", "ri-cloud-line"], ["local", "Local network", "Use the device IP when it is reachable from this network.", "ri-router-line"]] as const).map(([value, label, text, icon]) => (
                        <button key={value} type="button" aria-pressed={connection === value} onClick={() => setConnection(value)}
                          className={`min-h-11 rounded-xl border-2 p-3 text-left ${connection === value ? "border-primary bg-primary/5" : "border-border"}`}>
                          <span className="flex items-center gap-2 text-sm font-semibold"><i className={`${icon} text-primary`} aria-hidden="true" />{$ui(label)}</span>
                          <span className="mt-1 block text-xs text-muted-foreground">{$ui(text)}</span>
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  {connection === "local" && (
                    <>
                      <Field label="Device IP" required error={errors.ip}>
                        <input className={control} value={form.device_ip} placeholder="192.168.1.201" onChange={(event) => set({ device_ip: event.target.value })} />
                      </Field>
                      <Field label="Port" required error={errors.port}>
                        <input className={control} type="number" min={1} max={65535} value={form.device_port} onChange={(event) => set({ device_port: event.target.value })} />
                      </Field>
                      <p className="text-xs text-muted-foreground sm:col-span-2">{$ui("Same network only. The Samaki server must be able to reach this IP. If the machine is at another site, use Cloud ADMS / Push.")}</p>
                    </>
                  )}
                </>
              )}
              {errors.form && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{$ui(errors.form)}</p>}
            </div>
            {!assignmentOnly && <DeviceScreenGuide connection={connection} server={server} ip={form.device_ip} port={form.device_port} />}
          </div>
          <div className="flex justify-end gap-2 border-t border-border p-4">
            <button type="button" onClick={() => void close()} className="min-h-11 rounded-lg border border-border px-5 text-sm font-semibold">{$ui("Cancel")}</button>
            <button type="submit" disabled={saving} className="min-h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {$ui(saving ? "Saving..." : editingDevice ? "Save Changes" : "Connect Device")}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Mounted only while open, so every opening starts from a fresh form. */
export const BiometricDeviceModal = memo(function BiometricDeviceModal(props: BiometricDeviceModalProps) {
  return props.isOpen ? <DeviceForm key={props.editingDevice?.id ?? "new"} {...props} /> : null;
});
