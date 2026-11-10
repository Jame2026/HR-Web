import type { ClockLocation } from "../types";

export interface ClockLocationFormState {
  branch_id: string;
  name: string;
  address: string;
  city: string;
  latitude: string;
  longitude: string;
  geofence_radius_m: string;
  site_type: string;
  status: string;
}

export function createClockLocationForm(
  editingLocation: ClockLocation | null,
  branches: { id: string; name: string }[],
  defaultBranchId?: string,
): ClockLocationFormState {
  if (editingLocation) {
    return {
      branch_id: editingLocation.branch_id || branches[0]?.id || "",
      name: editingLocation.name || "",
      address: editingLocation.address || "",
      city: editingLocation.city || "Phnom Penh",
      latitude: editingLocation.latitude != null ? String(editingLocation.latitude) : "",
      longitude: editingLocation.longitude != null ? String(editingLocation.longitude) : "",
      geofence_radius_m: String(editingLocation.geofence_radius_m || 100),
      site_type: editingLocation.site_type || "Office",
      status: editingLocation.status === "inactive" ? "disabled" : editingLocation.status || "active",
    };
  }

  return {
    branch_id: defaultBranchId && defaultBranchId !== "all" ? defaultBranchId : branches[0]?.id || "",
    name: "",
    address: "",
    city: "Phnom Penh",
    latitude: "",
    longitude: "",
    geofence_radius_m: "100",
    site_type: "Office",
    status: "active",
  };
}
