import { resolveStorageImage } from "@/hooks/useStorageImage";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useRef, useCallback } from "react";
import { useAuth } from "@/features/auth";
import { invalidateMyEmployeeCache, useMyEmployee } from "@/hooks/useMyEmployee";
import { toast } from "@/components/Toast";
import { uploadMediaToS3, deleteS3File, getS3KeyFromUrl } from "@/lib/s3-storage";
import type { MyEmployee } from "../types";
import { updateEmployee } from "@/features/employees-hr/employees/services/employeeService";

interface UseProfileAvatarMutationsProps {
  employee: MyEmployee | null;
  setEmployee?: React.Dispatch<React.SetStateAction<MyEmployee | null>>;
}

export function useProfileAvatarMutations({ employee, setEmployee }: UseProfileAvatarMutationsProps) {
  const { user, updateProfile } = useAuth();
  const { employee: myEmpCached } = useMyEmployee();
  const [avatarSrc, setAvatarSrc] = useState<string | null>(null);
  const [savingCrop, setSavingCrop] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [editMenuOpen, setEditMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const avatarUrl =
    employee?.avatar_url ||
    myEmpCached?.avatar_url ||
    undefined;

  const handleAvatarSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !user) return;
      if (avatarUrl) {
        toast(
          appUiText("Remove photo first"),
          appUiText("Please remove your current profile photo before uploading a new one."),
          "error"
        );
        e.target.value = "";
        return;
      }
      if (!file.type.startsWith("image/")) {
        toast(appUiText("Invalid file"), appUiText("Please choose an image file."), "error");
        e.target.value = "";
        return;
      }
      setAvatarSrc(URL.createObjectURL(file));
      e.target.value = "";
    },
    [user, avatarUrl]
  );

  const handleCropConfirm = useCallback(
    async (blob: Blob) => {
      if (!user) return;
      if (avatarUrl) {
        toast(
          appUiText("Remove photo first"),
          appUiText("Please remove your current profile photo before uploading a new one."),
          "error"
        );
        return;
      }
      setSavingCrop(true);
      try {
        const s3File = new File([blob], "avatar.jpg", { type: "image/jpeg" });
        const s3Item = await uploadMediaToS3(s3File, { purpose: "employee-photo" });
        const publicUrl = s3Item.url;

        await updateProfile({ avatar_url: publicUrl });

        if (employee?.id) {
          const result = await updateEmployee(employee.id, { avatar_url: publicUrl });
          if (result.error) throw new Error(result.error.message);
          invalidateMyEmployeeCache();
        }
        // Reflect the new photo immediately in the profile page state.
        setEmployee?.((prev) => (prev ? { ...prev, avatar_url: publicUrl } : prev));
        toast(appUiText("Photo updated"), appUiText("Profile photo saved."), "success");
      } catch (err: any) {
        toast(appUiText("Upload failed"), err.message || appUiText("Could not upload photo."), "error");
      } finally {
        setSavingCrop(false);
        if (avatarSrc) URL.revokeObjectURL(avatarSrc);
        setAvatarSrc(null);
      }
    },
    [user, employee?.id, updateProfile, avatarSrc, avatarUrl, setEmployee]
  );

  const handleEditAvatar = useCallback(async () => {
    if (!user || !avatarUrl) return;
    try {
      const res = await fetch(await resolveStorageImage(avatarUrl));
      if (!res.ok) throw new Error("Could not read profile photo");
      const blob = await res.blob();
      setAvatarSrc(URL.createObjectURL(blob));
    } catch {
      toast(appUiText("Error"), appUiText("Could not load existing photo for editing."), "error");
    }
  }, [user, avatarUrl]);

  const handleRemoveAvatar = useCallback(async () => {
    if (!user) return;
    setRemovingAvatar(true);
    try {
      if (avatarUrl) {
        const key = getS3KeyFromUrl(avatarUrl);
        if (key) {
          try {
            await deleteS3File(key);
          } catch (error) {
            console.warn("Avatar object deletion failed:", error);
          }
        }
      }

      await updateProfile({ avatar_url: "" });

      if (employee?.id) {
        await updateEmployee(employee.id, { avatar_url: null });
        invalidateMyEmployeeCache();
      }
      // Clear the photo immediately in the profile page state.
      setEmployee?.((prev) => (prev ? { ...prev, avatar_url: null } : prev));
      toast(appUiText("Photo removed"), appUiText("Your profile photo has been reset to default."), "success");
    } catch (err: any) {
      toast(appUiText("Error"), err.message || appUiText("Could not remove photo."), "error");
    } finally {
      setRemovingAvatar(false);
    }
  }, [user, avatarUrl, employee?.id, updateProfile, setEmployee]);

  return {
    avatarSrc,
    setAvatarSrc,
    savingCrop,
    removingAvatar,
    editMenuOpen,
    setEditMenuOpen,
    fileInputRef,
    avatarUrl,
    handleAvatarSelect,
    handleCropConfirm,
    handleEditAvatar,
    closeCropModal: () => setAvatarSrc(""),
    handleRemoveAvatar,
  };
}
