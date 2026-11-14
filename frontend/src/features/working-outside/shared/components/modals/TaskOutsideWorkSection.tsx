import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";

interface LocationData {
  lat: number;
  lng: number;
  accuracy?: number;
  address?: string;
}

interface TaskOutsideWorkSectionProps {
  isOutsideWork: boolean;
  onToggleOutsideWork?: (val: boolean) => void;
  setIsOutsideWork?: (val: boolean) => void;
  location: LocationData | null;
  onSetLocation?: (loc: LocationData | null) => void;
  setLocation?: (loc: LocationData | null) => void;
}

export const TaskOutsideWorkSection = memo(function TaskOutsideWorkSection({
  isOutsideWork,
  onToggleOutsideWork,
  setIsOutsideWork,
  location,
  onSetLocation,
  setLocation,
}: TaskOutsideWorkSectionProps) {
  const $ui = useAppUiText();
  const toggleHandler = onToggleOutsideWork || setIsOutsideWork;
  const setLocationHandler = onSetLocation || setLocation;
  const [locating, setLocating] = useState(false);

  const captureLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        let addr = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          const data = await res.json();
          if (data && data.display_name) {
            addr = data.display_name;
          }
        } catch {
          // fallback to coordinates
        }
        setLocationHandler?.({
          lat: latitude,
          lng: longitude,
          accuracy: Math.round(accuracy),
          address: addr,
        });
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleAddressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (!val.trim()) {
      setLocationHandler?.(null);
    } else {
      setLocationHandler?.({
        lat: location?.lat || 0,
        lng: location?.lng || 0,
        accuracy: location?.accuracy,
        address: val,
      });
    }
  };

  return (
    <div className="rounded-2xl border border-border overflow-hidden bg-white shadow-2xs">
      {/* Toggle Banner */}
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(isOutsideWork)}
        onClick={() => toggleHandler?.(!isOutsideWork)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer hover:bg-accent select-none"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              isOutsideWork ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
            }`}
          >
            <i className="ri-map-pin-user-line text-base" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-foreground">{$ui("Outside Work")}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Check in with location, check out with a photo when done")}</p>
          </div>
        </div>

        {/* Switch Toggle */}
        <div
          className={`relative w-11 h-6 rounded-full transition-colors duration-200 shrink-0 p-0.5 flex items-center ${
            isOutsideWork ? "bg-primary" : "bg-slate-300"
          }`}
        >
          <span
            className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
              isOutsideWork ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </div>
      </button>

      {/* Expanded Capture Inputs */}
      {isOutsideWork && (
        <div className="px-4 pb-4 pt-2 border-t border-border bg-muted space-y-3 animate-in fade-in duration-150">
          {/* Location Capture */}
          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1 mb-1.5">
              <i className="ri-map-pin-2-fill text-emerald-600" />{$ui("Outside Work Location")}</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={location?.address || ""}
                  onChange={handleAddressChange}
                  placeholder={$ui("Type address or capture current location...")}
                  className="w-full pl-3 pr-8 py-2 bg-white border border-border rounded-xl text-xs font-medium text-foreground focus:outline-none focus:border-primary transition-colors"
                />
                {location?.address && (
                  <button
                    type="button"
                    onClick={() => setLocationHandler?.(null)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <i className="ri-close-circle-fill text-sm" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={captureLocation}
                disabled={locating}
                className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl text-emerald-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1 shrink-0"
                title={$ui("Capture Current GPS Location")}
              >
                <i className="ri-map-pin-user-line text-sm" />
                <span>{locating ? $ui("Locating...") : $ui("Capture")}</span>
              </button>
            </div>
            {location && location.lat !== 0 && location.lng !== 0 && (
              <div className="mt-1.5 flex items-center justify-between text-[10px] text-emerald-600 font-medium px-1">
                <span className="flex items-center gap-1">
                  <i className="ri-checkbox-circle-fill" />{$ui("GPS coordinates captured (")}{$ui(location.lat.toFixed(4))}, {$ui(location.lng.toFixed(4))})
                </span>
                {location.accuracy != null && (
                  <span>±{location.accuracy}{$ui("m accuracy")}</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
});
