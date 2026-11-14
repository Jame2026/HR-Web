import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo } from "react";
import type { WorkSiteFormState } from "../types";

interface WorkSiteGeofenceSectionProps {
  form: WorkSiteFormState;
  setForm: React.Dispatch<React.SetStateAction<WorkSiteFormState>>;
  addressLookup: string;
  setAddressLookup: (addr: string) => void;
  addressInputRef: React.RefObject<HTMLInputElement | null>;
  locating: boolean;
  geocoding: boolean;
  onUseCurrentLocation: () => void;
  onGeocodeAddress: () => void;
}

export const WorkSiteGeofenceSection = memo(function WorkSiteGeofenceSection({
  form,
  setForm,
  addressLookup,
  setAddressLookup,
  addressInputRef,
  locating,
  geocoding,
  onUseCurrentLocation,
  onGeocodeAddress,
}: WorkSiteGeofenceSectionProps) {
  const $ui = useAppUiText();
  return (
    <div className="border-t border-border pt-5">
      <div className="flex items-center justify-between mb-1.5">
        <label className="block text-[12px] font-semibold text-foreground">{$ui("Check-In Geofence (optional)")}</label>
        <button
          type="button"
          onClick={onUseCurrentLocation}
          disabled={locating}
          className="text-[11px] font-semibold text-primary hover:underline disabled:opacity-60 cursor-pointer"
        >
          <i className="ri-map-pin-user-line mr-1" />
          {locating ? $ui("Locating...") : $ui("Use my current location")}
        </button>
      </div>

      <div className="flex gap-2 mb-2">
        <input
          ref={addressInputRef}
          type="text"
          value={typeof addressLookup === "string" ? addressLookup : ""}
          onChange={(e) => setAddressLookup(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onGeocodeAddress();
            }
          }}
          placeholder={$ui("Or type an address or site name to look up...")}
          className="flex-1 min-w-0 px-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary"
        />
        <button
          type="button"
          onClick={onGeocodeAddress}
          disabled={geocoding || !addressLookup.trim()}
          className="px-3.5 py-2.5 border border-border rounded-lg text-[12px] font-semibold text-foreground hover:bg-accent disabled:opacity-60 cursor-pointer whitespace-nowrap"
        >
          {geocoding ? $ui("Looking up...") : $ui("Look up")}
        </button>
      </div>

      <p className="text-[11px] text-muted-foreground mb-2">
        <i className="ri-information-line mr-1" />{$ui("Usually building-accurate, but always double-check the result.")}</p>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <input
          type="number"
          step="any"
          value={form.latitude}
          onChange={(e) => setForm({ ...form, latitude: e.target.value })}
          placeholder={$ui("Latitude")}
          className="w-full px-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary"
        />
        <input
          type="number"
          step="any"
          value={form.longitude}
          onChange={(e) => setForm({ ...form, longitude: e.target.value })}
          placeholder={$ui("Longitude")}
          className="w-full px-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary"
        />
        <div className="col-span-2 sm:col-span-1 flex items-center gap-2">
          <input
            type="number"
            min="10"
            value={form.geofence_radius_m}
            onChange={(e) => setForm({ ...form, geofence_radius_m: e.target.value })}
            placeholder="100"
            className="w-20 px-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary"
          />
          <span className="text-[11px] text-muted-foreground">{$ui("meters radius")}</span>
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground mt-1.5">{$ui("Leave latitude/longitude blank to inherit location checks from the main branch.")}</p>
    </div>
  );
});
