import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import {
  hasGoogleMapsApiKey,
  isGoogleMapsAuthFailed,
  loadGoogleMaps,
  onGoogleMapsAuthFailure,
} from "@/lib/geocode";
import { googleMapsPlaceUrl, osmEmbedUrl } from "../locationMap";

interface LocationMapPreviewProps {
  title: string;
  markerColor: string;
  lat: number;
  lng: number;
}

function MapLoadingPlaceholder({ animate }: Readonly<{ animate: boolean }>) {
  return (
    <div
      className={cn(
        "absolute inset-0 flex flex-col items-center justify-center gap-2 bg-muted",
        animate && "animate-pulse",
      )}
      aria-hidden="true"
    >
      <i className="ri-map-2-line text-lg text-muted-foreground/60" />
      <span className="h-2 w-16 rounded-full bg-border" />
    </div>
  );
}

function renderGoogleMapInstance(
  container: HTMLDivElement,
  params: { lat: number; lng: number; title: string; markerColor: string },
  onReady: () => void,
): boolean {
  const maps = (window as any).google?.maps;
  if (!maps?.Map || !maps?.Marker) return false;
  const center = { lat: params.lat, lng: params.lng };
  const map = new maps.Map(container, {
    center,
    zoom: 16,
    disableDefaultUI: true,
    zoomControl: true,
    clickableIcons: false,
  });
  const marker = new maps.Marker({
    position: center,
    title: params.title,
    icon: {
      path: maps.SymbolPath.CIRCLE,
      fillColor: params.markerColor,
      fillOpacity: 1,
      strokeColor: "#ffffff",
      strokeWeight: 2,
      scale: 8,
    },
  });
  marker.setMap(map);
  if (maps.event?.addListenerOnce) {
    maps.event.addListenerOnce(map, "tilesloaded", onReady);
  }
  return true;
}

export function LocationMapPreview({
  title,
  markerColor,
  lat,
  lng,
}: Readonly<LocationMapPreviewProps>) {
  const $ui = useAppUiText();
  const mapRef = useRef<HTMLDivElement>(null);
  const coordKey = `${lat},${lng}`;
  const osmUrl = osmEmbedUrl(lat, lng);
  const [googleFailed, setGoogleFailed] = useState(
    () => !hasGoogleMapsApiKey() || isGoogleMapsAuthFailed(),
  );
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [osmTimedOut, setOsmTimedOut] = useState(false);

  const useGoogle = !googleFailed;
  const googleLoaded = useGoogle && loadedKey === coordKey;
  const osmLoaded = !useGoogle && loadedUrl === osmUrl;
  const mapLoaded = useGoogle ? googleLoaded : osmLoaded;

  useEffect(() => {
    if (!useGoogle) return;
    let cancelled = false;
    let timer: number | undefined;
    const fail = () => {
      if (!cancelled) setGoogleFailed(true);
    };
    const unsubscribe = onGoogleMapsAuthFailure(fail);

    loadGoogleMaps()
      .then(() => {
        if (cancelled || !mapRef.current) return;
        const markReady = () => {
          if (!cancelled) setLoadedKey(coordKey);
        };
        const mounted = renderGoogleMapInstance(
          mapRef.current,
          { lat, lng, title, markerColor },
          markReady,
        );
        if (!mounted) {
          fail();
          return;
        }
        timer = window.setTimeout(markReady, 2500);
      })
      .catch(fail);

    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
      unsubscribe();
    };
  }, [useGoogle, lat, lng, coordKey, title, markerColor]);

  useEffect(() => {
    if (useGoogle || osmLoaded) {
      setOsmTimedOut(false);
      return;
    }
    const timer = window.setTimeout(() => setOsmTimedOut(true), 8000);
    return () => window.clearTimeout(timer);
  }, [useGoogle, osmLoaded, osmUrl]);

  return (
    <div
      className="relative h-32 rounded-md overflow-hidden border border-border bg-muted"
      aria-busy={!mapLoaded && !osmTimedOut}
    >
      {useGoogle ? (
        <div
          ref={mapRef}
          aria-label={title}
          className={cn(
            "absolute inset-0 w-full h-full transition-opacity duration-300",
            googleLoaded ? "opacity-100" : "opacity-0",
          )}
        />
      ) : (
        <iframe
          title={title}
          src={osmUrl}
          referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => setLoadedUrl(osmUrl)}
          className={cn(
            "absolute inset-0 w-full h-full block border-0 transition-opacity duration-300",
            osmLoaded ? "opacity-100" : "opacity-0",
          )}
        />
      )}
      {!mapLoaded && <MapLoadingPlaceholder animate={useGoogle || !osmTimedOut} />}
      <a
        href={googleMapsPlaceUrl(lat, lng)}
        target="_blank"
        rel="noopener noreferrer"
        className="absolute bottom-1.5 right-1.5 z-10 bg-white/95 hover:bg-white text-[9px] font-semibold text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded shadow-2xs border border-border flex items-center gap-1"
      >
        <i className="ri-external-link-line" />{$ui("Google Maps")}
      </a>
    </div>
  );
}
