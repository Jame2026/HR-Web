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

export function GpsStep({ checkout = false, location, capturing, error, onCapture }: GpsStepProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-foreground">{$ui("Capture Current Work Site GPS")}</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {$ui(checkout ? "Capture your current location before checking out outside." : "Capture your current location before checking in for Working Outside.")}
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/50 p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <i className={`ri-map-pin-2-line text-lg ${capturing ? "animate-pulse" : ""}`} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">
            {capturing
              ? $ui("Getting your location…")
              : location
                ? $ui("Location captured")
                : $ui("Location not captured yet")}
          </p>
          <p className="text-xs text-muted-foreground">
            {location
              ? location.address || `${location.lat.toFixed(6)}, ${location.lng.toFixed(6)}`
              : $ui("Your coordinates are needed to record this Working Outside session.")}
          </p>
          {location && location.accuracy !== null && (
            <p className="mt-1 text-[11px] font-medium text-muted-foreground">
              {$ui("Accuracy")}: ±{location.accuracy} m
            </p>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <i className="ri-error-warning-line mt-0.5 shrink-0" />
          <span>{$ui(error)}</span>
        </p>
      )}

      {location && !error && (
        <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <i className="ri-checkbox-circle-line shrink-0" />
          <span>{$ui("GPS successfully captured.")}</span>
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onCapture}
          disabled={capturing}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-input bg-card px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-accent disabled:opacity-50"
        >
          <i className={`ri-refresh-line text-sm ${capturing ? "animate-spin" : ""}`} />
          {$ui("Recapture GPS")}
        </button>
        {location && (
          <a
            href={getGoogleMapsUrl(location.lat, location.lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            <i className="ri-external-link-line" />
            {$ui("View on Google Maps")}
          </a>
        )}
      </div>

      <p className="rounded-xl bg-muted/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
        {$ui("Working Outside records your location and GPS accuracy without using the office geofence.")}
      </p>
    </div>
  );
}
