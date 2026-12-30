import { useEffect, useRef, useState } from "react";
import { confirmAction } from "@/shared/components/ui/confirmation";
import { uiText as appUiText } from "@/i18n/ui-text";
import { courseFormApi, trainingApi } from "../../api/trainingApi";
import { newValues, serverErrors, toInput, validate, valuesFromCourse, type CourseFormValues, type FormErrors } from "./courseFormModel";
import { useRoomAvailability } from "./useRoomAvailability";

export interface CourseFormProps {
  /** null = new course. */
  courseId: string | null;
  initialDate?: string;
  defaultBranch: string;
  /** `saved` tells whether anything reached the server. */
  onClose: (saved: { id: string; created: boolean } | null) => void;
}

export function useCourseForm({ courseId, initialDate, defaultBranch, onClose }: CourseFormProps) {
  const [initial] = useState(() => newValues(defaultBranch, initialDate));
  const [values, setValues] = useState<CourseFormValues>(initial);
  /** The course as stored on the server, once it exists. */
  const [saved, setSaved] = useState<CourseFormValues | null>(null);
  const [savedId, setSavedId] = useState(courseId);
  const [loading, setLoading] = useState(!!courseId);
  const [loadError, setLoadError] = useState("");
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverRemoved, setCoverRemoved] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(0);
  const wrote = useRef(false);
  const busy = useRef(false);
  const availability = useRoomAvailability(values, saved, savedId, revision);

  useEffect(() => {
    if (!courseId) return;
    let current = true;
    trainingApi.course(courseId).then(
      (course) => {
        if (!current) return;
        const loaded = valuesFromCourse(course);
        setValues(loaded);
        setSaved(loaded);
        setCoverUrl(course.coverUrl);
        setLoading(false);
      },
      (error: Error) => { if (current) { setLoadError(error.message); setLoading(false); } },
    );
    return () => { current = false; };
  }, [courseId]);

  useEffect(() => {
    if (!coverFile) return;
    const url = URL.createObjectURL(coverFile);
    setPreview(url);
    return () => { URL.revokeObjectURL(url); setPreview(null); };
  }, [coverFile]);

  const update = (patch: Partial<CourseFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch)) delete next[key as keyof FormErrors];
      if ("url" in patch || "address" in patch || "locationType" in patch) delete next.location;
      return next;
    });
  };

  const cover = {
    url: coverFile ? preview : coverRemoved ? null : coverUrl,
    change: (file: File) => { setCoverFile(file); setCoverRemoved(false); },
    remove: () => { setCoverFile(null); setCoverRemoved(!!coverUrl); },
  };

  const result = () => (wrote.current && savedId ? { id: savedId, created: !courseId } : null);

  const requestClose = async () => {
    if (busy.current) return;
    const dirty = !loading && !loadError
      && (!!coverFile || coverRemoved || JSON.stringify(values) !== JSON.stringify(saved ?? initial));
    busy.current = true;
    const leave = !dirty || await confirmAction(appUiText("Discard your unsaved changes?"));
    busy.current = false;
    if (leave) onClose(result());
  };

  const submit = async () => {
    if (busy.current) return;
    const invalid = validate(values, saved);
    setErrors(invalid);
    setFormError("");
    if (Object.keys(invalid).length || (values.locationType === "room" && availability.conflict)) return;
    busy.current = true;
    setSaving(true);
    let id = savedId;
    let courseStored = false;
    try {
      const input = toInput(values);
      const course = id ? await courseFormApi.update(id, input) : await courseFormApi.create(input);
      id = course.id;
      courseStored = true;
      wrote.current = true;
      // A retry after a failed cover upload updates this course instead of creating another.
      setSavedId(id);
      setSaved(values);
      if (coverFile) await courseFormApi.setCover(id, coverFile);
      else if (coverRemoved) await courseFormApi.removeCover(id);
      onClose({ id, created: !courseId });
    } catch (error) {
      const message = (error as Error).message;
      if (courseStored) {
        setFormError(appUiText("The course was saved, but the cover image was not: {{value0}}", { value0: message }));
      } else {
        setErrors(serverErrors(error));
        setFormError(message);
        setRevision((current) => current + 1);
      }
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return {
    values, update, errors, formError, loading, loadError, saving, cover, submit, requestClose,
    exists: !!savedId, ...availability,
  };
}

export type CourseForm = ReturnType<typeof useCourseForm>;
