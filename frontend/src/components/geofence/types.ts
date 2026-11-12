export type GeofenceMode =
  | "checkin"
  | "checkout"
  | "auto_checkout"
  | "outside_warning"
  | "returned_notice";

export interface BranchGeofence {
  name: string;
  latitude: number | null;
  longitude: number | null;
  geofence_radius_m: number;
  work_start_time?: string | null;
  work_end_time?: string | null;
  break_start_time?: string | null;
  break_end_time?: string | null;
}

export interface GeofenceAlertState {
  branchName?: string;
  mode: GeofenceMode;
  title: string;
  message: string;
}
