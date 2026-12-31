import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { uploadMediaToS3, type MediaItem } from "@/lib/s3-storage";
import type { Task } from "@/features/missions";
import type { PendingFile } from "../components/modals/check-in/MediaUploadDropzone";

interface UseTaskCheckInOutMutationProps {
  taskId: string;
  mode: "check_in" | "check_out";
  task?: Task;
  onDone: () => void;
  onClose: () => void;
  showToast: (type: string, message: string) => void;
}

export function useTaskCheckInOutMutation({
  taskId,
  mode,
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

        for (let i = 0; i < files.length; i++) {
          setUploadProgress(`Uploading ${i + 1} of ${files.length}…`);
          const item = await uploadMediaToS3(files[i].file, { purpose: "working-outside" });
          mediaItems.push(item);
        }

        setUploadProgress(null);

        await api.post(isCheckIn ? "/working-outside/check-in" : "/working-outside/check-out", {
          record_id: taskId,
          latitude: location?.lat ?? task?.work_lat,
          longitude: location?.lng ?? task?.work_lng,
          accuracy_m: location?.accuracy ?? null,
          address: location?.address ?? null,
          image_url: mediaItems[0]?.url ?? null,
          media_urls: mediaItems.map((item) => item.url),
        });

        showToast("success", isCheckIn ? "Checked in — have a productive day!" : "Checked out — great work!");
        onDone();
        onClose();
      } catch (error) {
        const fallback = isCheckIn ? "Couldn't check in. Please try again." : "Couldn't check out. Please try again.";
        showToast("error", (error instanceof Error && error.message) || fallback);
      } finally {
        setSaving(false);
        setUploadProgress(null);
      }
    },
    [taskId, isCheckIn, task, showToast, onDone, onClose]
  );

  return {
    saving,
    uploadProgress,
    isCheckIn,
    submitCheckInOut,
  };
}
