import { api } from "@/shared/lib/apiClient";
import type {
  CatalogResponse, Course, CourseDetail, CourseInput, EligibleStaff, EnrollInput, EnrollResult, LearnerFilter, LearnerPage,
} from "./types";

const BASE = "/meetings-training/training";
const coursePath = (id: string) => `${BASE}/courses/${encodeURIComponent(id)}`;

export const LEARNER_PAGE_SIZE = 20;

/** Failed calls throw ApiClientError. */
export const trainingApi = {
  catalog: (branchId?: string | null) =>
    api.get<CatalogResponse>(`${BASE}/catalog${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ""}`),
  course: (id: string) => api.get<CourseDetail>(coursePath(id)),
  learners: (id: string, filter: LearnerFilter, page: number) =>
    api.get<LearnerPage>(`${coursePath(id)}/learners?filter=${filter}&page=${page}&pageSize=${LEARNER_PAGE_SIZE}`),
  eligible: (id: string) => api.get<EligibleStaff>(`${coursePath(id)}/eligible`),
  enroll: (id: string, input: EnrollInput) => api.post<EnrollResult>(`${coursePath(id)}/enroll`, input),
};

export interface TrainingRoom { id: string; name: string; capacity: number | null }
export interface RoomSlot { id: string; title: string; start_time: string; end_time: string }

export const courseFormApi = {
  create: (input: CourseInput) => api.post<Course>(`${BASE}/courses`, input),
  update: (id: string, input: CourseInput) => api.put<Course>(coursePath(id), input),
  /** The file is the raw request body, so it replaces the JSON body `put` would build. */
  setCover: (id: string, file: File) =>
    api.put<Course>(`${coursePath(id)}/cover`, undefined, { body: file, headers: { "Content-Type": file.type } }),
  removeCover: (id: string) => api.delete<Course>(`${coursePath(id)}/cover`),
  rooms: (branchId: string | null) =>
    api.get<TrainingRoom[]>(`${BASE}/rooms${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ""}`),
  roomSchedule: (roomId: string, date: string, branchId: string | null, excludeCourseId: string | null) => {
    const query = new URLSearchParams({ date });
    if (branchId) query.set("branchId", branchId);
    if (excludeCourseId) query.set("excludeCourseId", excludeCourseId);
    return api.get<RoomSlot[]>(`${BASE}/rooms/${encodeURIComponent(roomId)}/schedule?${query}`);
  },
};
