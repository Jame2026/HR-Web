import { useEffect, useRef } from "react";
import { useTraining } from "../../hooks/useTraining";

/**
 * The only link between the course page and the shared training modals.
 * `onChanged` runs when one of them closes.
 */
export function useCourseActions(courseId: string, onChanged: () => void) {
  const training = useTraining();
  const course = training.courses.find((item) => item.id === courseId);
  const modalOpen = training.showCourseModal || training.showEnrollModal;
  const wasOpen = useRef(false);

  useEffect(() => {
    if (wasOpen.current && !modalOpen) onChanged();
    wasOpen.current = modalOpen;
  }, [modalOpen, onChanged]);

  return {
    training,
    /** Edit and delete need the loaded course. */
    ready: !training.loading && !!course,
    edit: () => { if (course) void training.openEditCourse(course); },
    enroll: () => { if (course) training.openEnroll(course.id); },
    /** Confirms, then deletes. Resolves true when the course was deleted. */
    remove: async () => (course ? training.deleteCourse(course) : false),
  };
}
