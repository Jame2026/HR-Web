import { api } from "@/shared/lib/apiClient";
import type { Employee, AttendanceRecord, AttendanceScheduleOverride, WorkLocation, BiometricDevice } from "../types";

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const DEFAULT_TTL_MS = 5 * 60 * 1000;
const ATTENDANCE_TTL_MS = 60 * 1000;

class AttendanceCacheManager {
  private refCache = new Map<string, CacheEntry<any>>();
  private inflight = new Map<string, Promise<any>>();
  private attendanceCache = new Map<string, CacheEntry<{ records: AttendanceRecord[]; employees: Employee[]; recordEmployees: Employee[]; scheduleOverrides?: AttendanceScheduleOverride[] }>>();

  async getOrFetch<T>(key: string, fetcher: () => Promise<T>, ttlMs = DEFAULT_TTL_MS, force = false): Promise<T> {
    const cached = this.refCache.get(key);
    if (!force && cached && Date.now() - cached.timestamp < ttlMs) return cached.data;
    if (this.inflight.has(key)) return this.inflight.get(key) as Promise<T>;

    const promise = fetcher()
      .then((data) => {
        this.refCache.set(key, { data, timestamp: Date.now() });
        this.inflight.delete(key);
        return data;
      })
      .catch((err) => {
        this.inflight.delete(key);
        if (cached) return cached.data;
        throw err;
      });

    this.inflight.set(key, promise);
    return promise;
  }

  getCachedBranches() { return this.refCache.get("ref_branches")?.data || null; }
  getCachedWorkLocations() { return this.refCache.get("ref_work_locations")?.data || null; }
  getCachedTableValues(tbl: string) { return this.refCache.get(`ref_table_${tbl}`)?.data || null; }

  async getBranches(force = false): Promise<{ id: string; name: string }[]> {
    return this.getOrFetch("ref_branches", async () => {
      return api.get<{ id: string; name: string }[]>("/reference/branches");
    }, DEFAULT_TTL_MS, force);
  }

  async getWorkLocations(force = false): Promise<WorkLocation[]> {
    return this.getOrFetch("ref_work_locations", async () => {
      return api.get<WorkLocation[]>("/reference/work-locations");
    }, DEFAULT_TTL_MS, force);
  }

  async getTableValues(table: string, fallback: string[] = [], force = false): Promise<string[]> {
    return this.getOrFetch(`ref_table_${table}`, async () => {
      try {
        const endpointMap: Record<string, string> = {
          departments: "/reference/departments",
          divisions: "/reference/divisions",
          positions: "/reference/positions",
          employee_levels: "/reference/employee-levels",
        };
        const endpoint = endpointMap[table];
        if (!endpoint) return fallback;
        const data = await api.get<any[]>(endpoint);
        const vals = Array.from(new Set(data.map((d: any) => d.name).filter(Boolean)));
        return vals.length > 0 ? (vals as string[]) : fallback;
      } catch { return fallback; }
    }, DEFAULT_TTL_MS, force);
  }

  async getBiometricDevices(branchId: string, force = false): Promise<BiometricDevice[]> {
    if (!branchId) return [];
    return this.getOrFetch(`ref_bio_devices_${branchId}`, async () => {
      const data = await api.get<BiometricDevice[]>(`/reference/biometric-devices?branchId=${encodeURIComponent(branchId)}`);
      return data.filter((device) => device.branch_id === branchId);
    }, DEFAULT_TTL_MS, force);
  }

  async getMyEmployee(_email: string, force = false): Promise<Employee | null> {
    return this.getOrFetch("my_employee_me", async () => {
      try {
        return await api.get<Employee | null>("/employees/me");
      } catch {
        return null;
      }
    }, DEFAULT_TTL_MS, force);
  }

  getCachedAttendance(key: string) { return this.attendanceCache.get(key)?.data || null; }
  setCachedAttendance(key: string, data: { records: AttendanceRecord[]; employees: Employee[]; recordEmployees: Employee[]; scheduleOverrides?: AttendanceScheduleOverride[] }): void {
    this.attendanceCache.set(key, { data, timestamp: Date.now() });
  }
  isAttendanceFresh(key: string): boolean {
    const entry = this.attendanceCache.get(key);
    return !!(entry && Date.now() - entry.timestamp < ATTENDANCE_TTL_MS);
  }
  invalidateAttendance(branchId?: string): void {
    if (!branchId) { this.attendanceCache.clear(); return; }
    for (const key of this.attendanceCache.keys()) {
      if (key.includes(branchId)) this.attendanceCache.delete(key);
    }
  }
  invalidateAll(): void {
    this.refCache.clear();
    this.inflight.clear();
    this.attendanceCache.clear();
  }
}

export const attendanceCache = new AttendanceCacheManager();
