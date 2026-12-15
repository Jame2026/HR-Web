import { uiText as appUiText } from "@/i18n/ui-text";
import { toast } from "@/components/Toast";
import { notify } from "@/lib/notify";
import { notifyTelegramEvent, escapeTelegramHtml, hrNexusUrl } from "@/lib/telegramNotify";
import type { CourseFormState } from "../types";
import { recordTable } from "@/shared/api/recordTable";
import { asResult } from "@/shared/api/recordLookups";
import { api } from "@/shared/lib/apiClient";

async function notifyEnrolledEmployees(newCourse: CourseFormState, savedCourseId: string, resolvedBranchId: string | null, finalToEnroll: string[]) {
  // Fetch employee info to resolve their user_id & branch
  const { data: invitedEmps } = await asResult(api.get<any[]>("/employees/directory").then((rows) => rows.filter((e) => (finalToEnroll).includes(e.id))));

  const emails = (invitedEmps || []).map((e) => e.email).filter(Boolean);
  let userRolesMap = new Map<string, string>();
  if (emails.length > 0) {
    const { data: userRoles } = await asResult(Promise.all((emails).map((email: string) => api.post<string[]>("/reference/resolve-user-ids", { email }).then((ids) => ({ email, user_id: ids[0] || null })).catch(() => ({ email, user_id: null })))));
    if (userRoles) {
      userRolesMap = new Map(userRoles.map((ur) => [ur.email.toLowerCase(), ur.user_id]));
    }
  }

  const scheduleDetails = newCourse.scheduled_date
    ? ` scheduled on ${newCourse.scheduled_date}${newCourse.start_time ? ` at ${newCourse.start_time}` : ""}`
    : "";
  const locationDetails = newCourse.location ? ` at ${newCourse.location}` : "";

  // Send individual notifications to each invited employee
  await Promise.all(
    (invitedEmps || []).map(async (emp) => {
      const recipientUserId = emp.email ? userRolesMap.get(emp.email.toLowerCase()) || null : null;
      return notify({
        title: `Training Invitation: ${newCourse.title.trim()}`,
        message: `You have been invited and enrolled in "${newCourse.title.trim()}"${scheduleDetails}${locationDetails}.`,
        type: "info",
        source: "training",
        entityId: savedCourseId,
        recipientUserId,
        branchId: emp.branch_id || resolvedBranchId,
      });
    })
  );
}

export async function syncCourseEnrollments(newCourse: CourseFormState, savedCourseId: string | null, resolvedBranchId: string | null) {
    // Sync invited / enrolled employees
    if (savedCourseId) {
      const uniqueInvitedEmpIds = Array.from(new Set(newCourse.invited_employee_ids || []));

      // Query existing enrollments for this course
      const { data: existingEnrs } = await recordTable("training_enrollments")
        .select("id, employee_id")
        .eq("course_id", savedCourseId)
        .is("deleted_at", null);

      const existingMap = new Map((existingEnrs || []).map((x) => [x.employee_id, x.id]));
      const finalToEnroll = uniqueInvitedEmpIds.filter((id) => !existingMap.has(id));
      const toRemoveIds = (existingEnrs || [])
        .filter((x) => !uniqueInvitedEmpIds.includes(x.employee_id))
        .map((x) => x.id);

      // Remove deselected employees if editing
      if (toRemoveIds.length > 0) {
        await recordTable("training_enrollments").delete().in("id", toRemoveIds);
      }

      // Add newly selected employees
      if (finalToEnroll.length > 0) {
        const enrollRecords = finalToEnroll.map((empId) => ({
          course_id: savedCourseId,
          employee_id: empId,
          status: "enrolled",
          progress: 0,
          due_date: newCourse.scheduled_date || null,
        }));

        await recordTable("training_enrollments").insert(enrollRecords);

        await notifyEnrolledEmployees(newCourse, savedCourseId, resolvedBranchId, finalToEnroll);
      }
    }

}

async function notifyRoomBooking(newCourse: CourseFormState, matchedRoom: any, bookingId: string, actorName: string, resolvedBranchId: string | null) {
  // Notify branch admins / managers of the pending room reservation
  const floorText = `Floor ${matchedRoom.floor || 3}`;
  const timeText = `${newCourse.start_time}–${newCourse.end_time}`;

  await notify({
    source: "meeting_rooms",
    type: "info",
    title: "New Training Room Booking (Pending Approval)",
    message: `${actorName} reserved ${matchedRoom.name} (${floorText}) on ${newCourse.scheduled_date} (${timeText}) for training course "${newCourse.title.trim()}". Awaiting branch admin approval.`,
    entityId: bookingId,
    branchId: matchedRoom.branch_id || resolvedBranchId,
  });

  notifyTelegramEvent(
    `🚪 <b>New Training Room Booking Request</b>\n\n👤 <b>Requested By:</b> ${escapeTelegramHtml(actorName)}\n🏢 <b>Room:</b> ${escapeTelegramHtml(matchedRoom.name)} (${floorText})\n📅 <b>When:</b> ${newCourse.scheduled_date}, ${timeText}\n🎓 <b>Course:</b> ${escapeTelegramHtml(newCourse.title.trim())}\n⏳ <b>Status:</b> Pending Branch Admin Approval`,
    { text: "Open Meeting Rooms", url: hrNexusUrl("/meeting-rooms") }
  );
}

export async function syncCourseRoom(newCourse: CourseFormState, savedCourseId: string | null, resolvedBranchId: string | null, actorName: string) {
    // If course booked a meeting room, sync reservation into room_bookings
    const isRoomLocation = newCourse.location && newCourse.scheduled_date && newCourse.start_time && newCourse.end_time;
    const locLower = (newCourse.location || "").toLowerCase().trim();

    // Match the location to a meeting room; the server syncs the course's booking (overlap check,
    // pending approval, audit) and removes it when the course no longer uses a room.
    let matchedRoom: any = null;
    let roomsLoaded = true;
    if (isRoomLocation) {
      const { data: mRooms, error: roomsErr } = await asResult(
        api.get<any[]>(`/meetings-training/training/rooms${resolvedBranchId ? `?branchId=${encodeURIComponent(resolvedBranchId)}` : ""}`)
      );
      roomsLoaded = !roomsErr;
      matchedRoom = (mRooms || []).find((r) => {
        const rNameLower = r.name.toLowerCase().trim();
        return (
          locLower === rNameLower ||
          locLower.includes(rNameLower) ||
          rNameLower.includes(locLower.split(" (")[0].trim())
        );
      });
    }

    // If the room list could not be loaded, leave any existing booking alone rather than remove it.
    if (savedCourseId && roomsLoaded) {
      const combinedReqs = [
        ...(newCourse.special_requirements || []),
        newCourse.custom_requirement ? `Custom: ${newCourse.custom_requirement}` : null,
      ]
        .filter(Boolean)
        .join(", ") || "None";

      const combinedRef = [
        ...(newCourse.refreshments || []),
        newCourse.custom_refreshment ? `Custom: ${newCourse.custom_refreshment}` : null,
      ]
        .filter(Boolean)
        .join(", ") || "None";

      const { data: sync, error: syncErr } = await asResult(
        api.put<{ booking: { id: string } | null; created: boolean }>(`/meetings-training/training/courses/${savedCourseId}/room-booking`, {
          room_id: matchedRoom?.id ?? null,
          attendees_count: matchedRoom ? newCourse.invited_employee_ids?.length || matchedRoom.capacity || 10 : null,
          special_requirements: matchedRoom ? combinedReqs : null,
          refreshments: matchedRoom ? combinedRef : null,
        })
      );

      if (syncErr) {
        toast(appUiText("Room not booked"), appUiText("The course was saved, but the room booking failed: {{value0}}", { value0: (syncErr.message) }), "error");
      } else if (matchedRoom && sync?.created && sync.booking) {
        await notifyRoomBooking(newCourse, matchedRoom, sync.booking.id, actorName, resolvedBranchId);
      }
    }

}
