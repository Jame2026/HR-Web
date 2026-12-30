import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "@/components/Toast";
import { uiText as appUiText } from "@/i18n/ui-text";
import { confirmAction } from "@/shared/components/ui/confirmation";
import { trainingApi } from "../../api/trainingApi";
import type { Course, EligibleStaff } from "../../api/types";
import { notifyEnrollment } from "../../hooks/notifyEnrollment";

export interface EnrollStaffProps {
  initialCourseId: string | null;
  onClose: () => void;
  fetchData: () => Promise<void>;
}

/** A request whose superseded responses are ignored. `data` is null while loading or failed. */
function useRequest<T>(key: string | null, load: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ id: string; data: T | null }>();
  const id = key === null ? null : `${key}:${attempt}`;

  useEffect(() => {
    if (id === null) return;
    let active = true;
    load().then(
      (data) => { if (active) setResult({ id, data }); },
      () => { if (active) setResult({ id, data: null }); },
    );
    return () => { active = false; };
    // `id` identifies the request; `load` is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const current = result && result.id === id ? result : null;
  return {
    data: current?.data ?? null,
    loading: id !== null && !current,
    error: !!current && current.data === null,
    retry: () => setAttempt((n) => n + 1),
  };
}

export function useEnrollStaff({ initialCourseId, onClose, fetchData }: EnrollStaffProps) {
  const navigate = useNavigate();
  const [courseId, setCourseId] = useState(initialCourseId ?? "");
  /** null = not edited, so the course's own date is shown. */
  const [editedFinishBy, setEditedFinishBy] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  const catalog = useRequest<Course[]>("catalog", () => trainingApi.catalog().then((r) => r.courses));
  const eligible = useRequest<EligibleStaff>(courseId || null, () => trainingApi.eligible(courseId));
  const course = catalog.data?.find((item) => item.id === courseId);
  const finishBy = editedFinishBy ?? course?.finishBy?.slice(0, 10) ?? "";

  const query = search.trim().toLowerCase();
  const staff = eligible.data?.staff ?? [];
  const shown = query
    ? staff.filter((s) => s.name.toLowerCase().includes(query) || s.department?.toLowerCase().includes(query))
    : staff;

  const chooseCourse = (id: string) => {
    setCourseId(id);
    setEditedFinishBy(null);
    setSearch("");
    setSelected(new Set());
  };

  const toggle = (id: string) => setSelected((current) => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  const requestClose = async () => {
    if (busy.current) return;
    busy.current = true;
    const leave = selected.size === 0 || await confirmAction(appUiText("Discard your selected staff?"));
    busy.current = false;
    if (leave) onClose();
  };

  const submit = async () => {
    if (busy.current || !course || selected.size === 0) return;
    busy.current = true;
    setSaving(true);
    const employeeIds = [...selected];
    try {
      const { enrolled } = await trainingApi.enroll(course.id, { employeeIds, finishBy: finishBy || null });
      toast(appUiText("Success"), appUiText("{{value0}} staff enrolled", { value0: enrolled }), "success");
      onClose();
      void fetchData();
      navigate(`/training/${course.id}`);
      void notifyEnrollment(course, employeeIds, finishBy);
    } catch {
      busy.current = false;
      setSaving(false);
      toast(appUiText("Error"), appUiText("Failed to enroll employees"), "error");
    }
  };

  return {
    catalog, eligible, course, courseId, chooseCourse, finishBy, setFinishBy: setEditedFinishBy,
    search, setSearch, shown, selected, toggle,
    selectAll: () => setSelected((current) => new Set([...current, ...shown.map((s) => s.id)])),
    clear: () => setSelected(new Set()),
    saving, submit, requestClose,
  };
}

export type EnrollStaffState = ReturnType<typeof useEnrollStaff>;
