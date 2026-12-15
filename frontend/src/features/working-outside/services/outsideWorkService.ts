import { api } from "@/shared/lib/apiClient";
import { parseMissionRecord } from "@/features/missions";
import type { MissionRecord } from "@/features/missions";

export async function fetchAllOutsideWork(): Promise<MissionRecord[]> {
  const list = await api.get<any[]>("/working-outside");
  return (list || []).map(parseMissionRecord);
}

export async function checkInOutsideWork(payload: {
  record_id?: string;
  employee_code?: string;
  employee_id?: string;
  reason?: string | null;
  attachment?: { name: string; url: string };
  latitude: number;
  longitude: number;
  accuracy_m?: number | null;
  address?: string | null;
  image_url?: string | null;
  media_urls?: string[] | null;
}): Promise<any> {
  return await api.post("/working-outside/check-in", payload);
}

export async function checkOutOutsideWork(payload: {
  reason?: string; attachment?: { name: string; url: string };
  record_id?: string;
  employee_code?: string;
  latitude: number;
  longitude: number;
  accuracy_m?: number | null;
  address?: string | null;
  image_url?: string | null;
  media_urls?: string[] | null;
  finish_day?: boolean;
}): Promise<any> {
  return await api.post("/working-outside/check-out", payload);
}

export async function deleteOutsideWork(id: string): Promise<any> {
  return await api.delete(`/working-outside/${encodeURIComponent(id)}`);
}


export interface OutsideCheckoutContext {
  date: string; clockIn: string | null; clockOut: string | null; canCheckOut: boolean; blockedReason?: string | null;
  /** False when the employee never punched in, which the outside checkout now allows. */
  hasClockIn?: boolean;
}
export const fetchOutsideCheckoutContext = () => api.get<OutsideCheckoutContext>('/attendance/outside-check-out/context');
export function finishWorkdayOutside(payload: {
  latitude: number; longitude: number; accuracy: number; reason: string;
  address?: string | null; attachment: { name: string; url: string };
}) { return api.post('/attendance/outside-check-out', payload); }
