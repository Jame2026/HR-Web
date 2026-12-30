import { notify } from "@/lib/notify";
import { api } from "@/shared/lib/apiClient";
import type { Course } from "../api/types";

interface DirectoryEmployee { id: string; email: string | null; branch_id: string | null }

/** Tells newly enrolled staff about their course. Best-effort: never throws. */
export async function notifyEnrollment(course: Course, employeeIds: string[], finishBy: string) {
  try {
    const wanted = new Set(employeeIds);
    const staff = (await api.get<DirectoryEmployee[]>("/employees/directory")).filter((e) => wanted.has(e.id));
    const schedule = course.date ? ` scheduled on ${course.date}${course.startTime ? ` at ${course.startTime}` : ""}` : "";
    const location = course.location ? ` at ${course.location}` : "";
    const due = finishBy ? ` (Due: ${finishBy})` : "";

    await Promise.all(staff.map(async (employee) => {
      const userIds = employee.email
        ? await api.post<string[]>("/reference/resolve-user-ids", { email: employee.email }).catch(() => [])
        : [];
      return notify({
        title: `Training Enrollment: ${course.title}`,
        message: `You have been enrolled in "${course.title}"${schedule}${location}${due}.`,
        type: "info",
        source: "training",
        entityId: course.id,
        recipientUserId: userIds[0] || null,
        branchId: employee.branch_id,
      });
    }));
  } catch (error) {
    console.warn("Could not send enrollment notifications:", error);
  }
}
