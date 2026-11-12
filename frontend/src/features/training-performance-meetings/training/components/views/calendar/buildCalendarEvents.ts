import type { Course, Enrollment } from "../../../types";
import { FORMAT_CONFIG } from "../../../constants";
import type { CalendarEvent } from "./CalendarDayModal";

export function buildCalendarEvents(courses: Course[], enrollments: Enrollment[], todayStr: string): CalendarEvent[] {
    const events: CalendarEvent[] = [];

    // 1. Enrollment Due / Expiry Dates
    enrollments.forEach((e) => {
      if (e.due_date) {
        const isOverdue = e.due_date < todayStr && e.status !== "completed";
        const diffDays = Math.ceil((new Date(e.due_date).getTime() - new Date(todayStr).getTime()) / (1000 * 3600 * 24));
        const isDueSoon = diffDays >= 0 && diffDays <= 7 && e.status !== "completed";

        const empName = `${e.employees?.last_name || ""} ${e.employees?.first_name || ""}`.trim() || "Learner";
        const cTitle = e.training_courses?.title || "Course";

        events.push({
          id: `due-${e.id}`,
          date: e.due_date.slice(0, 10),
          type: "due",
          title: `Due: ${cTitle}`,
          subtitle: empName,
          status: e.status,
          course: e.training_courses,
          enrollment: e,
          isOverdue,
          isDueSoon,
        });
      }

      // 2. Completed / Certified Dates
      if (e.completed_at) {
        const empName = `${e.employees?.last_name || ""} ${e.employees?.first_name || ""}`.trim() || "Learner";
        const cTitle = e.training_courses?.title || "Course";

        events.push({
          id: `completed-${e.id}`,
          date: e.completed_at.slice(0, 10),
          type: "completed",
          title: `Completed: ${cTitle}`,
          subtitle: empName,
          status: "completed",
          course: e.training_courses,
          enrollment: e,
        });
      }
    });

    // 3. Standalone scheduled course dates
    courses.forEach((c) => {
      if (c.scheduled_date) {
        events.push({
          id: `course-${c.id}`,
          date: c.scheduled_date.slice(0, 10),
          type: "due",
          title: `Class: ${c.title}`,
          subtitle: `${FORMAT_CONFIG[c.format || "in-person"].label} · ${c.instructor || "Self-Paced"}`,
          status: c.status,
          course: c,
        });
      }
    });

    return events;
}
