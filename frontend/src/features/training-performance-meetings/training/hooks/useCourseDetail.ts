import { useCallback, useEffect, useState } from "react";
import { trainingApi } from "../api/trainingApi";
import type { CourseDetail, LearnerFilter, LearnerPage } from "../api/types";

/** One course. Keeps showing it while reloading; responses of superseded requests are ignored. */
export function useCourseDetail(id: string, enabled: boolean) {
  const [state, setState] = useState<{ course: CourseDetail | null; error: unknown }>({ course: null, error: null });
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => {
    setState((current) => ({ ...current, error: null }));
    setRevision((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    trainingApi.course(id).then(
      (course) => { if (active) setState({ course, error: null }); },
      (error: unknown) => { if (active) setState({ course: null, error }); },
    );
    return () => { active = false; };
  }, [id, enabled, revision]);

  return { ...state, revision, reload };
}

/** One page of learners. `counts` stays from the previous response while the next one loads. */
export function useCourseLearners(id: string, filter: LearnerFilter, page: number, revision: number) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data: LearnerPage | null }>();
  const key = `${filter}:${page}:${revision}:${attempt}`;

  useEffect(() => {
    let active = true;
    trainingApi.learners(id, filter, page).then(
      (data) => { if (active) setResult({ key, data }); },
      () => { if (active) setResult({ key, data: null }); },
    );
    return () => { active = false; };
  }, [id, filter, page, key]);

  const current = result?.key === key ? result : null;
  return {
    data: current?.data ?? null,
    counts: result?.data?.counts,
    loading: !current,
    error: !!current && !current.data,
    retry: () => setAttempt((n) => n + 1),
  };
}
