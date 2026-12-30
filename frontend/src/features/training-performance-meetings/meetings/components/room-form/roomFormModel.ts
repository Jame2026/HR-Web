import { ApiClientError } from "@/shared/lib/apiClient";
import type { MeetingRoom } from "../../types";
import { roomColors } from "./roomColors";

export type BookingScope = "company" | "branch";
export type Room = MeetingRoom & { booking_scope?: BookingScope };
export type RoomBranch = { id: string; name: string };

export interface RoomValues {
  name: string;
  branch: string;
  floor: number;
  scope: BookingScope;
  /** Kept as typed text so the field can be emptied while editing. */
  capacity: string;
  color: string;
  amenities: string[];
}

export type RoomErrors = Partial<Record<keyof RoomValues, string>>;

export const isHexColor = (color?: string | null): color is string => /^#[0-9a-f]{6}$/i.test(color ?? "");
export const sameColor = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function roomValues(room: Room | null, branches: RoomBranch[], defaultBranch: string): RoomValues {
  const fallbackBranch = branches.some((branch) => branch.id === defaultBranch) ? defaultBranch : "";
  return {
    name: room?.name ?? "",
    branch: room ? room.branch_id ?? "" : fallbackBranch,
    floor: room?.floor ?? 1,
    scope: room?.booking_scope ?? "branch",
    capacity: room ? String(room.capacity ?? "") : "8",
    color: isHexColor(room?.color) ? room.color : roomColors[0].value,
    amenities: room?.amenities ?? [],
  };
}

export function validateRoom(values: RoomValues): RoomErrors {
  const errors: RoomErrors = {};
  const seats = Number(values.capacity);
  if (!values.name.trim()) errors.name = "Enter a room name";
  if (!values.branch) errors.branch = "Choose a branch";
  if (!Number.isInteger(seats) || seats < 1) errors.capacity = "Enter a whole number of seats, at least 1";
  return errors;
}

export const toRoomInput = (values: RoomValues) => ({
  name: values.name.trim(),
  branch_id: values.branch,
  booking_scope: values.scope,
  floor: values.floor,
  capacity: Number(values.capacity),
  color: values.color,
  amenities: values.amenities,
});

const SERVER_KEYS: Record<string, keyof RoomValues> = { branch_id: "branch", booking_scope: "scope" };

export function roomServerErrors(error: unknown): RoomErrors {
  if (!(error instanceof ApiClientError)) return {};
  if (error.statusCode === 409) return { name: "A room with this name already exists in this branch" };
  const fields: Record<string, string[] | string | undefined> = error.details?.fieldErrors ?? {};
  return Object.fromEntries(
    Object.entries(fields).map(([key, messages]) => [SERVER_KEYS[key] ?? key, Array.isArray(messages) ? messages[0] : messages]),
  );
}
