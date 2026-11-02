import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { uploadMediaToS3, type MediaItem } from "@/lib/s3-storage";
import type { Task } from "../types";
import type { PendingFile } from "../components/modals/check-in/MediaUploadDropzone";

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
          await api.post(`/tasks/${taskId}/outside-work`, {
            mode,
            location: location
              ? { lat: location.lat, lng: location.lng, accuracy: location.accuracy ?? null, address: location.address ?? null }
              : null,
            mediaItems,
          });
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
    [taskId, mode, isCheckIn, recordTable, task, showToast, onDone, onClose]
  );

  return {
    saving,
    uploadProgress,
    isCheckIn,
    submitCheckInOut,
  };
}
