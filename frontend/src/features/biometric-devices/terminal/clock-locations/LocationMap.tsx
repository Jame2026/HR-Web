import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useUiText as useAppUiText } from "@/hooks/useUiText";

const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
// A drawn pin avoids Leaflet's image files, which bundlers do not copy.
const PIN = L.divIcon({ className: "", html: '<i class="ri-map-pin-2-fill" style="font-size:32px;color:#1565C0"></i>', iconSize: [32, 32], iconAnchor: [16, 31] });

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
  const layers = useRef<{ map: L.Map; marker: L.Marker; circle: L.Circle } | null>(null);
  const move = useRef(onMove);
  move.current = onMove;
  const [failed, setFailed] = useState(false);
  const draggable = Boolean(onMove);

  useEffect(() => {
    if (!element.current) return;
    const map = L.map(element.current, { center: [latitude, longitude], zoom: 17, scrollWheelZoom: false });
    L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 })
      .on("tileerror", () => setFailed(true))
      .on("tileload", () => setFailed(false))
      .addTo(map);
    L.control.scale({ imperial: false }).addTo(map);
    const circle = L.circle([latitude, longitude], { radius, color: "#1565C0", dashArray: "6 6", fillOpacity: 0.15 }).addTo(map);
    const marker = L.marker([latitude, longitude], { icon: PIN, draggable }).addTo(map);
    marker.on("dragend", () => {
      const point = marker.getLatLng();
      move.current?.(point.lat, point.lng);
    });
    layers.current = { map, marker, circle };
    // The dialog is still animating when the map is created.
    const timer = window.setTimeout(() => map.invalidateSize(), 200);
    return () => { window.clearTimeout(timer); layers.current = null; map.remove(); };
    // Created once; position and radius are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draggable]);

  useEffect(() => {
    const current = layers.current;
    if (!current) return;
    current.marker.setLatLng([latitude, longitude]);
    current.circle.setLatLng([latitude, longitude]).setRadius(radius);
    current.map.setView([latitude, longitude]);
  }, [latitude, longitude, radius]);

  return (
    <div>
      <div ref={element} className="h-56 w-full overflow-hidden rounded-lg border border-border" role="application" aria-label={$ui("Map")} />
      {failed && <p role="status" className="mt-1 text-xs text-amber-800">{$ui("The map could not load. The coordinates are still correct.")}</p>}
    </div>
  );
}
