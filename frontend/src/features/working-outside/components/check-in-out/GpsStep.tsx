import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { getGoogleMapsUrl } from "../../shared/geoUtils";
import type { CapturedLocation } from "../../shared/checkInFlow";

interface GpsStepProps {
  checkout?: boolean;
  location: CapturedLocation | null;
  capturing: boolean;
  error: string | null;
  onCapture: () => void;
}

/** Accuracy above this is still usable, but the employee should know it is rough. */
const POOR_ACCURACY_M = 100;

export function GpsStep({ checkout = false, location, capturing, error, onCapture }: GpsStepProps) {
  const $ui = useAppUiText();
  const status = capturing ? "loading" : error || !location ? "err" : "ok";
  const poor = location?.accuracy != null && location.accuracy > POOR_ACCURACY_M;

  return (
    <div className="space-y-4">
      <h2 className="text-[17px] font-semibold text-foreground">{$ui("Your location")}</h2>

      <div
        className={`rounded-2xl border p-6 text-center ${
          status === "ok"
            ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/30"
            : status === "err"
              ? "border-rose-200 bg-rose-50/60 dark:border-rose-900 dark:bg-rose-950/30"
              : "border-border bg-muted/40"
        }`}
      >
        <span
          aria-hidden="true"
          className={`relative mx-auto mb-3.5 grid size-16 place-items-center rounded-full ${
            status === "ok"
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
              : status === "err"
                ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                : "bg-primary/10 text-primary"
          }`}
        >
          {capturing && (
            <span className="absolute -inset-1.5 animate-ping rounded-full border-2 border-primary/60" />
          )}
          <i
            className={`text-2xl ${
              capturing ? "ri-loader-4-line animate-spin" : status === "ok" ? "ri-check-line" : status === "err" ? "ri-error-warning-line" : "ri-map-pin-2-line"
            }`}
          />
        </span>

        <p className="text-[15px] font-semibold text-foreground" aria-live="polite">
          {capturing
            ? $ui("Locating…")
            : location
              ? $ui("Location captured")
              : $ui("Location not captured yet")}
        </p>

        <p className="mt-1 break-words text-[13px] text-muted-foreground">
          {capturing
            ? $ui("Getting your location…")
            : location
              ? location.address || `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`
              : error
                ? $ui(error)
                : $ui("Your coordinates are needed to record this Working Outside session.")}
        </p>

        {location && !capturing && location.accuracy != null && (
          <p
            className={`mt-2.5 inline-block rounded-full border border-border bg-white px-2.5 py-0.5 text-xs font-medium dark:bg-card ${
              poor ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300"
            }`}
          >
            ±{location.accuracy} m{poor ? ` · ${$ui("weak signal")}` : ""}
          </p>
        )}

        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={onCapture}
            disabled={capturing}
            className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-primary hover:underline disabled:opacity-50"
          >
            <i className={`ri-refresh-line text-sm ${capturing ? "animate-spin" : ""}`} />
            {status === "err" ? $ui("Try again") : $ui("Refresh")}
          </button>
          {location && (
            <a
              href={getGoogleMapsUrl(location.lat, location.lng)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline"
            >
              <i className="ri-external-link-line" />
              {$ui("View on Google Maps")}
            </a>
          )}
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        {$ui(
          checkout
            ? "Capture your current location before checking out outside."
            : "Working Outside records your location and GPS accuracy without using the office geofence.",
        )}
      </p>
    </div>
  );
}
