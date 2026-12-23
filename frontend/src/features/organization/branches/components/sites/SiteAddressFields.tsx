import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useState } from "react";
import { FormRow } from "../profile/FormRow";
import { COUNTRIES } from "../profile/countriesData";
import { reverseGeocode } from "../../utils/reverseGeocode";
import type { WorkSiteFormState } from "../../types";
import { toast } from "@/components/Toast";

interface Props {
  form: WorkSiteFormState;
  setForm: React.Dispatch<React.SetStateAction<WorkSiteFormState>>;
  isReadOnly?: boolean;
}

export function SiteAddressFields({ form, setForm, isReadOnly = false }: Props) {
  const $ui = useAppUiText();
  const [detectingGps, setDetectingGps] = useState(false);

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      toast.warning(appUiText("Geolocation is not supported by your browser"));
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        const geocoded = await reverseGeocode(lat, lng);
        setDetectingGps(false);

        setForm((prev) => ({
          ...prev,
          latitude: lat,
          longitude: lng,
          address: geocoded?.address || prev.address,
          city: geocoded?.city || prev.city,
          province: geocoded?.province || prev.province,
          postal_code: geocoded?.postal_code || prev.postal_code,
          country: geocoded?.country || prev.country,
        }));
      },
      () => setDetectingGps(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-1 pt-4 border-t border-border">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-bold text-[#0088cc] uppercase tracking-wider">{$ui("Address Info")}</h3>
        {!isReadOnly && (
          <button
            type="button"
            onClick={handleCaptureGps}
            disabled={detectingGps}
            className="inline-flex items-center gap-1.5 px-2 py-1 text-xs text-[#0088cc] hover:bg-blue-50 dark:hover:bg-slate-800 rounded transition-colors cursor-pointer disabled:opacity-50"
          >
            {detectingGps ? (
              <>
                <i className="ri-loader-4-line animate-spin text-sm" />
                <span className="text-[11px]">{$ui("Capturing GPS...")}</span>
              </>
            ) : form.latitude ? (
              <>
                <i className="ri-map-pin-2-fill text-sm text-emerald-600 dark:text-emerald-400" />
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  {form.latitude}, {form.longitude}
                </span>
              </>
            ) : (
              <span className="text-[11px] flex items-center gap-1">
                <i className="ri-map-pin-line text-sm" />{$ui("Capture GPS")}</span>
            )}
          </button>
        )}
      </div>

      <FormRow label={$ui("Address")} alignTop>
        <textarea
          rows={2}
          disabled={isReadOnly}
          value={form.address}
          onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
          placeholder={$ui("Address")}
          className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3] resize-y disabled:bg-muted dark:disabled:bg-slate-800/60"
        />
      </FormRow>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <FormRow label={$ui("City")}>
          <input
            type="text"
            disabled={isReadOnly}
            value={form.city}
            onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))}
            placeholder={$ui("City")}
            className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-[#2b8de3] disabled:bg-muted"
          />
        </FormRow>
        <FormRow label={$ui("Province")}>
          <input
            type="text"
            disabled={isReadOnly}
            value={form.province}
            onChange={(e) => setForm((prev) => ({ ...prev, province: e.target.value }))}
            placeholder={$ui("Province")}
            className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-[#2b8de3] disabled:bg-muted"
          />
        </FormRow>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <FormRow label={$ui("Postal Code")}>
          <input
            type="text"
            disabled={isReadOnly}
            value={form.postal_code}
            onChange={(e) => setForm((prev) => ({ ...prev, postal_code: e.target.value }))}
            placeholder={$ui("Postal Code")}
            className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-[#2b8de3] disabled:bg-muted"
          />
        </FormRow>
        <FormRow label={$ui("Country")}>
          <select
            disabled={isReadOnly}
            value={form.country || "Cambodia"}
            onChange={(e) => setForm((prev) => ({ ...prev, country: e.target.value }))}
            className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-[#2b8de3] cursor-pointer disabled:cursor-not-allowed"
          >
            {COUNTRIES.map((c) => (
              <option key={`${c.code}-${c.name}`} value={c.name}>
                {c.flag} {c.name}
              </option>
            ))}
          </select>
        </FormRow>
      </div>

      <FormRow label={$ui("GPS & Geofence")} alignTop>
        <div className="space-y-1.5 w-full">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <input
              type="text"
              disabled={isReadOnly}
              value={form.latitude}
              onChange={(e) => setForm((prev) => ({ ...prev, latitude: e.target.value }))}
              placeholder={$ui("Latitude")}
              className="w-full sm:w-[140px] px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-[#2b8de3] disabled:bg-muted"
            />
            <input
              type="text"
              disabled={isReadOnly}
              value={form.longitude}
              onChange={(e) => setForm((prev) => ({ ...prev, longitude: e.target.value }))}
              placeholder={$ui("Longitude")}
              className="w-full sm:w-[140px] px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-[#2b8de3] disabled:bg-muted"
            />
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="10"
                max="5000"
                disabled={isReadOnly}
                value={form.geofence_radius_m || "100"}
                onChange={(e) => setForm((prev) => ({ ...prev, geofence_radius_m: e.target.value }))}
                placeholder="100"
                className="w-20 px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-[#2b8de3] disabled:bg-muted"
              />
              <span className="text-xs text-muted-foreground whitespace-nowrap">{$ui("meters radius")}</span>
            </div>
          </div>
        </div>
      </FormRow>
    </div>
  );
}
