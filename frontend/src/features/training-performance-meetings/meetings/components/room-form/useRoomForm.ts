import { useEffect, useRef, useState } from "react";
import { confirmAction } from "@/shared/components/ui/confirmation";
import { api, ApiClientError } from "@/shared/lib/apiClient";
import { uiText as appUiText } from "@/i18n/ui-text";
import { roomServerErrors, roomValues, toRoomInput, validateRoom, type Room, type RoomBranch, type RoomErrors, type RoomValues } from "./roomFormModel";

const ROOMS = "/meetings-training/meeting-rooms/rooms";
const roomPath = (id: string) => `${ROOMS}/${encodeURIComponent(id)}`;

export interface RoomFormOptions {
  /** null = new room. */
  room: Room | null;
  branches: RoomBranch[];
  defaultBranch: string;
  /** `saved` tells whether anything reached the server. */
  onClose: (saved: boolean) => void;
}

export function useRoomForm({ room, branches, defaultBranch, onClose }: RoomFormOptions) {
  const [initial] = useState(() => roomValues(room, branches, defaultBranch));
  const [values, setValues] = useState(initial);
  /** The values as stored on the server, once this form has saved them. */
  const [saved, setSaved] = useState<RoomValues | null>(null);
  const [savedId, setSavedId] = useState(room?.id ?? null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoRemoved, setPhotoRemoved] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<RoomErrors>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  /** Counts refused saves, so the form can jump to the first problem each time. */
  const [refused, setRefused] = useState(0);
  const wrote = useRef(false);
  const busy = useRef(false);
  const storedPhoto = room?.image_url ?? null;

  useEffect(() => {
    if (!photoFile) return;
    const url = URL.createObjectURL(photoFile);
    setPreview(url);
    return () => { URL.revokeObjectURL(url); setPreview(null); };
  }, [photoFile]);

  const update = (patch: Partial<RoomValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch)) delete next[key as keyof RoomValues];
      // A duplicate name depends on the branch too.
      if ("branch" in patch) delete next.name;
      return next;
    });
  };

  const photo = {
    url: photoFile ? preview : photoRemoved ? null : storedPhoto,
    change: (file: File) => { setPhotoFile(file); setPhotoRemoved(false); },
    remove: () => { setPhotoFile(null); setPhotoRemoved(!!storedPhoto); },
  };

  const requestClose = async () => {
    if (busy.current) return;
    const dirty = !!photoFile || photoRemoved || JSON.stringify(values) !== JSON.stringify(saved ?? initial);
    busy.current = true;
    const leave = !dirty || await confirmAction(appUiText("Discard your unsaved changes?"));
    busy.current = false;
    if (leave) onClose(wrote.current);
  };

  const submit = async () => {
    if (busy.current) return;
    const invalid = validateRoom(values);
    setErrors(invalid);
    setFormError("");
    if (Object.keys(invalid).length) {
      setRefused((count) => count + 1);
      return;
    }
    busy.current = true;
    setSaving(true);
    let roomStored = false;
    try {
      const input = toRoomInput(values);
      const stored = savedId ? await api.put<Room>(roomPath(savedId), input) : await api.post<Room>(ROOMS, input);
      const id = savedId ?? stored.id;
      roomStored = true;
      wrote.current = true;
      // A retry after a failed photo upload updates this room instead of creating another.
      setSavedId(id);
      setSaved(values);
      // The file is the raw request body, so it replaces the JSON body `put` would build.
      if (photoFile) await api.put(`${roomPath(id)}/photo`, undefined, { body: photoFile, headers: { "Content-Type": photoFile.type } });
      else if (photoRemoved) await api.delete(`${roomPath(id)}/photo`);
      onClose(true);
    } catch (error) {
      // Storage and server faults are never shown verbatim.
      if (roomStored) {
        setFormError("The room was saved, but the photo was not. Try saving again.");
        return;
      }
      const fieldErrors = roomServerErrors(error);
      setErrors(fieldErrors);
      setRefused((count) => count + 1);
      const status = error instanceof ApiClientError ? error.statusCode : 500;
      if (status !== 409) setFormError(status < 500 ? (error as Error).message : "The room could not be saved. Try again.");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return { values, update, errors, formError, saving, photo, submit, requestClose, exists: !!savedId, refused };
}

export type RoomForm = ReturnType<typeof useRoomForm>;
