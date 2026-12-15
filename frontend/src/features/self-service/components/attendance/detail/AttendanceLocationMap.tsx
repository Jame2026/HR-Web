import { useEffect, useRef, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { loadGoogleMaps, onGoogleMapsAuthFailure } from "@/lib/geocode";

export interface MapPoint {
  lat: number | null | undefined;
  lng: number | null | undefined;
}

interface AttendanceLocationMapProps {
  office: { lat: number | null; lng: number | null; radius: number; name?: string };
  checkIn?: MapPoint | null;
  checkOut?: MapPoint | null;
  loading?: boolean;
}

function hasPoint(point?: MapPoint | null): point is { lat: number; lng: number } {
  return Number.isFinite(point?.lat) && Number.isFinite(point?.lng);
}

export function AttendanceLocationMap({ office, checkIn, checkOut, loading = false }: Readonly<AttendanceLocationMapProps>) {
  const $ui = useUiText();
  const mapRef = useRef<HTMLDivElement>(null);
  const [mapState, setMapState] = useState<"loading" | "ready" | "error">("loading");
  const hasOffice = hasPoint(office);
  const hasCheckIn = hasPoint(checkIn);
  const hasCheckOut = hasPoint(checkOut);

  useEffect(() => {
    let cancelled = false;
    if (loading) {
      setMapState("loading");
      return;
    }
    if (!hasOffice) {
      setMapState("error");
      return;
    }

    setMapState("loading");
    const unsubscribeAuth = onGoogleMapsAuthFailure(() => {
      if (!cancelled) setMapState("error");
    });
    loadGoogleMaps()
      .then(() => {
        if (cancelled || !mapRef.current) return;
        const maps = (window as any).google.maps;
        const centre = { lat: office.lat as number, lng: office.lng as number };
        const map = new maps.Map(mapRef.current, {
          center: centre,
          zoom: 18,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
        });
        const bounds = new maps.LatLngBounds();
        bounds.extend(centre);

        const area = new maps.Circle({
          map,
          center: centre,
          radius: Math.max(1, office.radius || 100),
          fillColor: "#38bdf8",
          fillOpacity: 0.14,
          strokeColor: "#0284c7",
          strokeOpacity: 0.8,
          strokeWeight: 1.5,
        });
        const areaBounds = area.getBounds();
        if (areaBounds) bounds.union(areaBounds);

        const addMarker = (point: { lat: number; lng: number }, title: string, color: string) => {
          bounds.extend(point);
          const marker = new maps.Marker({
            position: point,
            title: $ui(title),
            icon: {
              path: maps.SymbolPath.CIRCLE,
              fillColor: color,
              fillOpacity: 1,
              strokeColor: "#ffffff",
              strokeWeight: 2,
              scale: 7,
            },
          });
          marker.setMap(map);
        };
        if (hasPoint(checkIn)) addMarker(checkIn, "Check In", "#10b981");
        if (hasPoint(checkOut)) addMarker(checkOut, "Check Out", "#f97316");
        map.fitBounds(bounds, 36);
        if (!cancelled) setMapState("ready");
      })
      .catch(() => {
        if (!cancelled) setMapState("error");
      });

    return () => {
      cancelled = true;
      unsubscribeAuth();
    };
  }, [$ui, office.lat, office.lng, office.radius, checkIn, checkOut, hasOffice, loading]);

  return (
    <section aria-label={$ui("Location Map")} className="rounded-2xl border border-slate-100 bg-card p-4 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.25)] dark:border-border">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-foreground">{$ui("Location Map")}</h2>
        <span className="text-[10px] font-semibold text-muted-foreground">
          {$ui("{{value0}}m radius", { value0: Math.round(office.radius || 100) })}
        </span>
      </div>

      <div className="relative h-56 overflow-hidden rounded-xl border border-border bg-muted sm:h-72 lg:h-[26rem]" aria-busy={loading || mapState === "loading"}>
        <div ref={mapRef} className="h-full w-full" aria-label={$ui("Location Map")} />
        {(loading || mapState === "loading") && (
          <output className="absolute inset-0 block animate-pulse bg-muted">
            <span className="sr-only">{$ui("Loading...")}</span>
            <span aria-hidden="true" className="absolute left-1/2 top-1/2 block h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-100 dark:bg-sky-950" />
          </output>
        )}
        {mapState === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-muted px-4 text-center text-muted-foreground">
            <i aria-hidden="true" className="ri-map-pin-off-line text-2xl" />
            <p className="text-xs">{$ui(hasOffice ? "Unable to load the location map." : "Office location is not configured.")}</p>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-sky-500 bg-sky-400/30" />{$ui("Work Area")}</span>
        <span className={`inline-flex items-center gap-1.5 ${hasCheckIn ? "" : "opacity-50"}`}><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />{$ui("Check In")}</span>
        <span className={`inline-flex items-center gap-1.5 ${hasCheckOut ? "" : "opacity-50"}`}><span className="h-2.5 w-2.5 rounded-full bg-orange-500" />{$ui("Check Out")}</span>
      </div>
      {!hasCheckIn && <p className="mt-2 text-[11px] text-muted-foreground">{$ui("No GPS location recorded")}</p>}
    </section>
  );
}
