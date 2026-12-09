import { loadGoogleMaps } from "@/lib/geocode";

export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const ACCEPTED_MEDIA_TYPES = "image/*,video/*";

type AddressComponent = { long_name: string; types: string[] };

/**
 * Cambodian address in Street → Village (Phum) → Sangkat/Khum → Khan/Srok → Province order.
 * Google spreads these levels over several results, so each level takes the first match found
 * across all of them. Missing levels are skipped (Google often lacks villages).
 */
function formatCambodianAddress(results: Array<{ address_components?: AddressComponent[] }>): string | null {
  const components = results.flatMap((result) => result.address_components ?? []);
  const pick = (...types: string[]) =>
    types.map((type) => components.find((component) => component.types.includes(type))?.long_name).find(Boolean);
  const street = [pick("street_number"), pick("route")].filter(Boolean).join(" ") || pick("premise", "establishment");
  const parts = [
    street,
    pick("neighborhood", "sublocality_level_2"), // Village (Phum)
    pick("sublocality_level_1", "sublocality"), // Sangkat / Khum
    pick("administrative_area_level_2", "locality"), // Khan / Srok
    pick("administrative_area_level_1"), // Province / Capital
    pick("country"),
  ];
  const unique = parts.filter((part, index): part is string =>
    !!part && parts.findIndex((other) => other?.toLowerCase() === part.toLowerCase()) === index);
  // Too little detail to be useful: let the caller fall back to Google's own text.
  return unique.length >= 3 ? unique.join(", ") : null;
}

export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    await loadGoogleMaps();
    const geocoder = new (window as any).google.maps.Geocoder();
    return await new Promise<string>((resolve, reject) => {
      geocoder.geocode({ location: { lat, lng } }, (results: any[], status: string) => {
        if (status === "OK" && results?.[0]) resolve(formatCambodianAddress(results) ?? results[0].formatted_address);
        else reject(new Error(status));
      });
    });
  } catch {
    return null;
  }
}

export function getGoogleMapsUrl(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null) return "#";
  return `https://www.google.com/maps?q=${lat},${lng}`;
}
