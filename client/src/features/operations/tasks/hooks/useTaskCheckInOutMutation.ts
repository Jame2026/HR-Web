import { useState, useCallback } from "react";
import { uploadMediaToS3, type MediaItem } from "@/lib/s3-storage";
import { api } from "@/shared/lib/apiClient";
import type { PendingFile } from "../components/modals/check-in/MediaUploadDropzone";

interface UseTaskCheckInOutMutationProps {
  taskId: string;
  mode: "check_in" | "check_out";
  onDone: () => void;
  onClose: () => void;
  showToast: (type: string, message: string) => void;
}

export function useTaskCheckInOutMutation({
  taskId,
  mode,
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

        await api.post(`/tasks/${encodeURIComponent(taskId)}/outside-work`, {
          mode, location: location || null, mediaItems,
        });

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
    [taskId, isCheckIn, mode, showToast, onDone, onClose]
  );

  return {
    saving,
    uploadProgress,
    isCheckIn,
    submitCheckInOut,
  };
}
