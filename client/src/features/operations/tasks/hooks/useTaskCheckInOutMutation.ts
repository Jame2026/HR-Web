import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { api } from "@/shared/lib/apiClient";
import { uploadMediaToS3, type MediaItem } from "@/lib/s3-storage";
import type { Task } from "../types";
import type { PendingFile } from "../components/modals/check-in/MediaUploadDropzone";
import { syncCheckInAttendance, syncCheckOutAttendance } from "./taskAttendanceSync";
import { notifyMissionCheckIn } from "../services/missionNotificationService";

interface UseTaskCheckInOutMutationProps {
  taskId: string;
  employeeId: string;
  mode: "check_in" | "check_out";
  recordTable?: "tasks" | "working-outside";
  task?: Task;
  onDone: () => void;
  onClose: () => void;
  showToast: (type: string, message: string) => void;
}

export function useTaskCheckInOutMutation({
  taskId,
  employeeId,
  mode,
  recordTable = "tasks",
  task,
  onDone,
  onClose,
  showToast,
}: UseTaskCheckInOutMutationProps) {
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);

  const isCheckIn = mode === "check_in";

  const submitCheckInOut = useCallback(
    async (location: any, files: PendingFile[]) => {
      setSaving(true);
      try {
        const mediaItems: MediaItem[] = [];
        const folder = `outside-work/${taskId}/${isCheckIn ? "in" : "out"}`;

        for (let i = 0; i < files.length; i++) {
          setUploadProgress(`Uploading ${i + 1} of ${files.length}…`);
          const item = await uploadMediaToS3(files[i].file, folder);
          mediaItems.push(item);
        }

        setUploadProgress(null);

        const data: Record<string, any> = {};
        if (isCheckIn) {
          if (location) {
            data.work_lat = location.lat;
            data.work_lng = location.lng;
            data.work_accuracy_m = location.accuracy;
            data.work_address = location.address;
          }
          if (mediaItems.length > 0) {
            data.work_image_url = mediaItems[0].url;
            data.work_media_urls = mediaItems;
          }
          data.work_status = "checked_in";
          data.work_checked_in_at = new Date().toISOString();
        } else {
          if (location) {
            data.work_check_out_lat = location.lat;
            data.work_check_out_lng = location.lng;
            data.work_check_out_accuracy_m = location.accuracy;
            data.work_check_out_address = location.address;
          }
          if (mediaItems.length > 0) {
            data.work_check_out_image_url = mediaItems[0].url;
            data.work_check_out_media_urls = mediaItems;
          }
          data.work_status = "checked_out";
          data.work_checked_out_at = new Date().toISOString();
        }

        if (recordTable === "working-outside") {
          await api.post(isCheckIn ? "/working-outside/check-in" : "/working-outside/check-out", {
            record_id: taskId,
            latitude: location?.lat ?? task?.work_lat,
            longitude: location?.lng ?? task?.work_lng,
            accuracy_m: location?.accuracy ?? null,
            address: location?.address ?? null,
            image_url: mediaItems[0]?.url ?? null,
            media_urls: mediaItems.map((item) => item.url),
          });
        } else {
          const { error: dbError } = await supabase.from("tasks").update(data).eq("id", taskId);
          if (dbError) throw dbError;
        }

        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;

        if (isCheckIn) {
          // Record to attendance log (attendance_records)
          await syncCheckInAttendance(employeeId, timeStr, now, location, task?.work_address, task?.title);

          // Alert notification: Telegram group + in-app notification to supervisors/account
          notifyMissionCheckIn({
            employeeId,
            taskId,
            taskTitle: task?.title || "Outside Mission",
            timeStr,
            location,
            photoUrl: mediaItems[0]?.url || null,
          }).catch((notifErr) => console.warn("Failed to notify mission check-in:", notifErr));
        } else {
          await syncCheckOutAttendance(employeeId, timeStr, now);
        }

        showToast("success", isCheckIn ? "Checked in — have a productive day!" : "Checked out — great work!");
        onDone();
        onClose();
      } catch {
        showToast("error", isCheckIn ? "Couldn't check in. Please try again." : "Couldn't check out. Please try again.");
      } finally {
        setSaving(false);
        setUploadProgress(null);
      }
    },
    [taskId, employeeId, isCheckIn, recordTable, task, showToast, onDone, onClose]
  );

  return {
    saving,
    uploadProgress,
    isCheckIn,
    submitCheckInOut,
  };
}
