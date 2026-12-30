
const GOOGLE_MAPS_API_KEY = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_GOOGLE_MAPS_API_KEY;

let loadPromise: Promise<void> | null = null;
let authFailed = false;
let authHookInstalled = false;
const authFailureListeners = new Set<() => void>();

function installAuthFailureHook() {
  if (typeof window === "undefined" || authHookInstalled) return;
  authHookInstalled = true;
  const win = window as any;
  const previous = win.gm_authFailure;
  win.gm_authFailure = (...args: unknown[]) => {
    authFailed = true;
    loadPromise = null;
    if (typeof previous === "function") previous(...args);
    authFailureListeners.forEach((listener) => listener());
  };
}

export function hasGoogleMapsApiKey(): boolean {
  return Boolean(GOOGLE_MAPS_API_KEY?.trim());
}

export function isGoogleMapsAuthFailed(): boolean {
  return authFailed;
}

export function onGoogleMapsAuthFailure(listener: () => void): () => void {
  installAuthFailureHook();
  authFailureListeners.add(listener);
  return () => {
    authFailureListeners.delete(listener);
  };
}

export function loadGoogleMaps(): Promise<void> {
  if (authFailed) return Promise.reject(new Error("Google Maps authentication failed."));
  if ((window as any).google?.maps?.Geocoder && (window as any).google?.maps?.places?.Autocomplete) return Promise.resolve();
  if (!hasGoogleMapsApiKey()) return Promise.reject(new Error("Google Maps isn't configured (missing API key)."));
  installAuthFailureHook();
  if (!loadPromise) {
    loadPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places`;
      script.async = true;
      script.onload = () => {
        if (authFailed) reject(new Error("Google Maps authentication failed."));
        else resolve();
      };
      script.onerror = () => {
        loadPromise = null; // allow retrying instead of caching a permanent failure
        reject(new Error("Failed to load Google Maps."));
      };
      document.head.appendChild(script);
    });
  }
  return loadPromise;
}

export interface GeocodeResult {
  lat: number;
  lng: number;
  formattedAddress: string;
  city?: string;

  precise: boolean;
}

function cityFrom(components: any[] = []): string {
  const find = (type: string) => components.find((part) => part.types?.includes(type))?.long_name;
  return find("locality") ?? find("administrative_area_level_1") ?? "";
}

export async function geocodeAddress(address: string): Promise<GeocodeResult> {
  await loadGoogleMaps();
  const geocoder = new (window as any).google.maps.Geocoder();
  return new Promise((resolve, reject) => {
    geocoder.geocode({ address }, (results: any[], status: string) => {
      if (status === "OK" && results?.[0]) {
        const loc = results[0].geometry.location;
        resolve({
          lat: loc.lat(),
          lng: loc.lng(),
          formattedAddress: results[0].formatted_address,
          precise: results[0].geometry.location_type === "ROOFTOP",
        });
      } else if (status === "ZERO_RESULTS") {
        reject(new Error("No location found for that address."));
      } else {
        reject(new Error(`Geocoding failed (${status}).`));
      }
    });
  });
}

export async function reverseGeocode(lat: number, lng: number): Promise<GeocodeResult> {
  await loadGoogleMaps();
  const geocoder = new (window as any).google.maps.Geocoder();
  return new Promise((resolve, reject) => {
    geocoder.geocode({ location: { lat, lng } }, (results: any[], status: string) => {
      if (status === "OK" && results?.[0]) {
        const loc = results[0].geometry.location;
        resolve({
          lat: loc.lat(),
          lng: loc.lng(),
          formattedAddress: results[0].formatted_address,
          city: cityFrom(results[0].address_components),
          precise: results[0].geometry.location_type === "ROOFTOP",
        });
      } else if (status === "ZERO_RESULTS") {
        reject(new Error("No address found for your current location."));
      } else {
        reject(new Error(`Reverse geocoding failed (${status}).`));
      }
    });
  });
}
