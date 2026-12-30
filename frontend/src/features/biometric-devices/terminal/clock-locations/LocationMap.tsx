import { useEffect, useRef, useState } from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { loadGoogleMaps, onGoogleMapsAuthFailure } from "@/lib/geocode";

interface Props {
  latitude: number;
  longitude: number;
  radius: number;
  /** Given when the pin may be dragged. */
  onMove?: (latitude: number, longitude: number) => void;
}

export function LocationMap({ latitude, longitude, radius, onMove }: Readonly<Props>) {
  const $ui = useAppUiText();
  const element = useRef<HTMLDivElement>(null);
  const layers = useRef<{ map: any; marker: any; circle: any } | null>(null);
  const move = useRef(onMove);
  move.current = onMove;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const draggable = Boolean(onMove);

  useEffect(() => {
    let cancelled = false;
    const unsubscribeAuth = onGoogleMapsAuthFailure(() => setFailed(true));
    loadGoogleMaps()
      .then(() => {
        if (cancelled || !element.current) return;
        const maps = (window as any).google.maps;
        const center = { lat: latitude, lng: longitude };
        const map = new maps.Map(element.current, {
          center,
          zoom: 17,
          scrollwheel: false,
          scaleControl: true,
          streetViewControl: false,
          clickableIcons: false,
        });
        const circle = new maps.Circle({
          map, center, radius, strokeColor: "#1565C0", strokeWeight: 2, fillColor: "#1565C0", fillOpacity: 0.15,
        });
        const marker = new maps.Marker({ map, position: center, draggable });
        marker.addListener("dragend", () => {
          const point = marker.getPosition();
          move.current?.(point.lat(), point.lng());
        });
        layers.current = { map, marker, circle };
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      unsubscribeAuth();
      layers.current?.marker.setMap(null);
      layers.current?.circle.setMap(null);
      layers.current = null;
      setReady(false);
    };
    // Created once; position and radius are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draggable]);

  useEffect(() => {
    const current = layers.current;
    if (!ready || !current) return;
    const center = { lat: latitude, lng: longitude };
    current.marker.setPosition(center);
    current.circle.setCenter(center);
    current.circle.setRadius(radius);
    current.map.setCenter(center);
  }, [ready, latitude, longitude, radius]);

  return (
    <div>
      <div ref={element} className="h-56 w-full overflow-hidden rounded-lg border border-border" role="application" aria-label={$ui("Map")} />
      {failed && <p role="status" className="mt-1 text-xs text-amber-800">{$ui("The map could not load. The coordinates are still correct.")}</p>}
    </div>
  );
}
