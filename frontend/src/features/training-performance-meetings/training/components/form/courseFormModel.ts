import { ApiClientError } from "@/shared/lib/apiClient";
import type { CourseCategory, CourseDetail, CourseInput, LocationType } from "../../api/types";
import { toCategory } from "../catalog/categories";
import { todayIso } from "../catalog/dates";

/** `branch` value for a company-wide course ('' = nothing chosen yet). */
export const COMPANY_WIDE = "company";

export interface CourseFormValues {
  title: string;
  category: CourseCategory;
  branch: string;
  date: string;
  startTime: string;
  endTime: string;
  locationType: LocationType;
  roomId: string;
  url: string;
  address: string;
  instructor: string;
  description: string;
  finishBy: string;
}

export type FormErrors = Partial<Record<keyof CourseFormValues | "location", string>>;

function nextWorkingDay(): string {
  const day = new Date();
  do day.setDate(day.getDate() + 1); while (day.getDay() === 0 || day.getDay() === 6);
  return day.toLocaleDateString("en-CA");
}

export function newValues(defaultBranch: string, initialDate?: string): CourseFormValues {
  return {
    title: "", category: "General", branch: defaultBranch,
    date: initialDate && initialDate > todayIso() ? initialDate : nextWorkingDay(),
    startTime: "09:00", endTime: "11:00", locationType: "room", roomId: "", url: "", address: "",
    instructor: "", description: "", finishBy: "",
  };
}

export function valuesFromCourse(course: CourseDetail): CourseFormValues {
  const locationType = course.locationType ?? (course.location ? "offsite" : "room");
  return {
    title: course.title,
    category: toCategory(course.category),
    branch: course.branchId ?? COMPANY_WIDE,
    date: course.date ?? nextWorkingDay(),
    startTime: course.startTime?.slice(0, 5) ?? "09:00",
    endTime: course.endTime?.slice(0, 5) ?? "11:00",
    locationType,
    roomId: course.roomId ?? "",
    url: locationType === "online" ? course.location ?? "" : "",
    address: locationType === "offsite" ? course.location ?? "" : "",
    instructor: course.instructor ?? "",
    description: course.description,
    finishBy: course.finishBy?.slice(0, 10) ?? "",
  };
}

export const branchIdOf = (values: CourseFormValues) =>
  values.branch && values.branch !== COMPANY_WIDE ? values.branch : null;

export function toInput(values: CourseFormValues): CourseInput {
  const { locationType } = values;
  return {
    title: values.title.trim(),
    category: values.category,
    branchId: branchIdOf(values),
    date: values.date,
    startTime: values.startTime,
    endTime: values.endTime,
    locationType,
    roomId: locationType === "room" ? values.roomId : null,
    location: locationType === "room" ? null : (locationType === "online" ? values.url : values.address).trim(),
    instructor: values.instructor.trim() || null,
    description: values.description.trim() || null,
    finishBy: values.finishBy || null,
  };
}

const isHttpUrl = (value: string) => {
  try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; }
};

/** `saved` is the stored course when editing: an unchanged schedule may lie in the past. */
export function validate(values: CourseFormValues, saved: CourseFormValues | null): FormErrors {
  const errors: FormErrors = {};
  if (!values.title.trim()) errors.title = "Title is required";
  if (!values.branch) errors.branch = "Choose who the course is open to";
  if (!values.date) errors.date = "Choose a date";
  if (!values.startTime) errors.startTime = "Choose a start time";
  if (!values.endTime) errors.endTime = "Choose an end time";
  else if (values.endTime <= values.startTime) errors.endTime = "End time must be after start time";
  if (values.locationType === "room" && !values.roomId) errors.roomId = "Choose a meeting room";
  if (values.locationType === "online" && !isHttpUrl(values.url.trim())) {
    errors.location = "Enter a meeting link starting with http:// or https://";
  }
  if (values.locationType === "offsite" && !values.address.trim()) errors.location = "Enter the address";
  const moved = !saved || saved.date !== values.date || saved.startTime !== values.startTime;
  if (moved && values.date && new Date(`${values.date}T${values.startTime || "00:00"}`) < new Date()) {
    errors.date = "The course cannot start in the past";
  }
  return errors;
}

/** Field errors of a server validation response, keyed like the form. */
export function serverErrors(error: unknown): FormErrors {
  if (!(error instanceof ApiClientError)) return {};
  const fields: Record<string, string[] | undefined> = error.details?.fieldErrors ?? {};
  return Object.fromEntries(
    Object.entries(fields).map(([key, messages]) => [key === "branchId" ? "branch" : key, messages?.[0]]),
  );
}

export function durationMinutes({ startTime, endTime }: CourseFormValues): number {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  return startTime && endTime ? Math.max(0, minutes(endTime) - minutes(startTime)) : 0;
}
