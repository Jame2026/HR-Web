import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { CLOCK_IN_TYPES, STATUS_LABELS, type ClockLocationItem } from "./model";
import { LocationMap } from "./LocationMap";

interface Props {
  location: ClockLocationItem;
  branchName: string;
  canManage: boolean;
  onEdit: () => void;
  onClose: () => void;
}

export function ViewGpsDialog({ location, branchName, canManage, onEdit, onClose }: Readonly<Props>) {
  const $ui = useAppUiText();
  const [label, tone] = STATUS_LABELS[location.status_label];
  const type = CLOCK_IN_TYPES.find(([key]) => key === location.clock_in_type)?.[1];
  const radius = location.geofence_radius_m;
  const facts: [string, string | number][] = [
    ["Latitude", location.latitude ?? $ui("Not available")],
    ["Longitude", location.longitude ?? $ui("Not available")],
    ["Allowed radius", radius ? `${radius} m` : $ui("Not available")],
    ["Clock-in type", type ? $ui(type) : $ui("Not set")],
    ["Employees", location.employees.length],
    ["Clock-ins today", location.clock_ins_today],
  ];
  const maps = `https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogTitle className="flex flex-wrap items-center gap-2">
          {location.name}
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${tone}`}>{$ui(label)}</span>
        </DialogTitle>
        <DialogDescription>
          {[branchName, location.address, location.city].filter(Boolean).join(" · ")}
        </DialogDescription>
        {location.latitude !== null && location.longitude !== null && (
          <LocationMap latitude={location.latitude} longitude={location.longitude} radius={radius ?? 100} />
        )}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {facts.map(([name, value]) => (
            <div key={name} className="rounded-lg border border-border p-3">
              <dt className="text-xs text-muted-foreground">{$ui(name)}</dt>
              <dd className="text-sm font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap justify-end gap-2">
          {canManage && (
            <button type="button" onClick={onEdit} className="h-11 rounded-lg border border-border px-4 text-sm font-semibold">{$ui("Edit location")}</button>
          )}
          <a href={maps} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
            {$ui("Open in Google Maps")}
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}
