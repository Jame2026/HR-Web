import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import type { DocumentFolder, FolderFormState } from "../types";
import { INITIAL_FOLDER_FORM, FOLDER_COLOR_PRESETS } from "../constants";

interface UseFolderMutationsProps {
  targetBranch: string | null;
  loadData: () => Promise<void>;
  folders: DocumentFolder[];
  activeCategory: string;
  setActiveCategory: (cat: string) => void;
  setExpandedFolderIds: React.Dispatch<React.SetStateAction<Set<string>>>;
}

export function useFolderMutations({
  targetBranch,
  loadData,
  folders,
  activeCategory,
  setActiveCategory,
  setExpandedFolderIds,
}: UseFolderMutationsProps) {
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [editingFolder, setEditingFolder] = useState<DocumentFolder | null>(null);
  const [folderForm, setFolderForm] = useState<FolderFormState>(INITIAL_FOLDER_FORM);
  const [folderSubmitting, setFolderSubmitting] = useState(false);

  const openNewFolderModal = useCallback(
    (presetParentId?: string) => {
      setEditingFolder(null);
      setFolderForm({
        ...INITIAL_FOLDER_FORM,
        parentId: presetParentId || (activeCategory !== "all" ? activeCategory : ""),
        colorPreset: FOLDER_COLOR_PRESETS[Math.floor(Math.random() * FOLDER_COLOR_PRESETS.length)].id,
      });
      setShowFolderModal(true);
    },
    [activeCategory]
  );

  const openEditFolderModal = useCallback((folder: DocumentFolder) => {
    setEditingFolder(folder);
    const preset = FOLDER_COLOR_PRESETS.find((p) => p.color === folder.color)?.id || "navy";
    setFolderForm({
      label: folder.label,
      description: folder.description || "",
      icon: folder.icon,
      colorPreset: preset,
      parentId: folder.parent_id || "",
    });
    setShowFolderModal(true);
  }, []);

  const handleSaveFolder = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!folderForm.label.trim()) {
        toast(appUiText("Validation Error"), appUiText("Folder name is required."), "error");
        return;
      }
      setFolderSubmitting(true);

      const colorPresetObj =
        FOLDER_COLOR_PRESETS.find((p) => p.id === folderForm.colorPreset) || FOLDER_COLOR_PRESETS[0];

      try {
        if (editingFolder) {
          await api.put(`/document-folders/${encodeURIComponent(editingFolder.id)}`, {
              name: folderForm.label.trim(),
              description: folderForm.description.trim() || null,
              icon: folderForm.icon,
              color: colorPresetObj.color,
              bg: colorPresetObj.bg,
              parent_id: folderForm.parentId || null,
            });
          toast(appUiText("Folder Updated"), appUiText("Folder \"{{value0}}\" updated.", { value0: (folderForm.label) }), "success");
        } else {
          const slugId =
            folderForm.label
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "_")
              .replace(/^_+|_+$/g, "") +
            "_" +
            Math.random().toString(36).substring(2, 6);

          await api.post("/document-folders", {
            id: slugId,
            name: folderForm.label.trim(),
            description: folderForm.description.trim() || null,
            icon: folderForm.icon,
            color: colorPresetObj.color,
            bg: colorPresetObj.bg,
            parent_id: folderForm.parentId || null,
            branch_id: targetBranch,
          });
          toast(appUiText("Folder Created"), appUiText("Folder \"{{value0}}\" created.", { value0: (folderForm.label) }), "success");

          if (folderForm.parentId) {
            setExpandedFolderIds((prev) => new Set([...prev, folderForm.parentId]));
          }
          setActiveCategory(slugId);
        }

        setShowFolderModal(false);
        await loadData();
      } catch (err: any) {
        toast(appUiText("Error"), err.message || appUiText("Failed to save folder"), "error");
      } finally {
        setFolderSubmitting(false);
      }
    },
    [folderForm, editingFolder, targetBranch, loadData, setExpandedFolderIds, setActiveCategory]
  );

  const handleDeleteFolder = useCallback(
    async (folder: DocumentFolder) => {
      const hasSubfolders = folders.some((f) => f.parent_id === folder.id);
      if (hasSubfolders) {
        toast(appUiText("Cannot Delete"), appUiText("This folder contains subfolders. Please delete or move them first."), "error");
        return;
      }
      if (!await confirmAction(appUiText("Are you sure you want to delete folder \"{{value0}}\"?", { value0: (folder.label) }))) return;

      try {
        await api.delete(`/document-folders/${encodeURIComponent(folder.id)}`);

        toast(appUiText("Folder Deleted"), appUiText("Folder \"{{value0}}\" removed.", { value0: (folder.label) }), "success");
        if (activeCategory === folder.id) {
          setActiveCategory("all");
        }
        await loadData();
      } catch (err: any) {
        toast(appUiText("Error"), err.message || appUiText("Failed to delete folder"), "error");
      }
    },
    [folders, activeCategory, setActiveCategory, loadData]
  );

  return {
    showFolderModal,
    setShowFolderModal,
    editingFolder,
    folderForm,
    setFolderForm,
    folderSubmitting,
    openNewFolderModal,
    openEditFolderModal,
    handleSaveFolder,
    handleDeleteFolder,
  };
}
