import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { Document, DocumentFolder } from "../types";

interface DocumentLibraryResponse {
  documents: Document[];
  folders: DocumentFolder[];
}

interface UseDocumentsDataProps {
  isPartnerBranchBlocked: boolean;
  targetBranch: string | null;
  canManageDocs: boolean;
  selectedDocId?: string | null;
  setSelectedDoc: React.Dispatch<React.SetStateAction<Document | null>>;
}

export function useDocumentsData({
  isPartnerBranchBlocked,
  targetBranch,
  selectedDocId,
  setSelectedDoc,
}: UseDocumentsDataProps) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [folders, setFolders] = useState<DocumentFolder[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (isPartnerBranchBlocked || !targetBranch) {
      setDocuments([]);
      setFolders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams({ branchId: targetBranch });
      const data = await api.get<DocumentLibraryResponse>(`/documents?${params.toString()}`);
      setDocuments(data.documents);
      setFolders(data.folders);
    } catch (error) {
      console.error("Failed to load document library:", error);
      setDocuments([]);
      setFolders([]);
    } finally {
      setLoading(false);
    }
  }, [isPartnerBranchBlocked, targetBranch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDownload = useCallback(
    async (doc: Document) => {
      if (doc.file_url) {
        window.open(doc.file_url, "_blank");
      } else {
        toast(appUiText("Download"), appUiText("No attached file or external URL found for this document."), "error");
        return;
      }
      let downloadCount = (doc.download_count || 0) + 1;
      try {
        const result = await api.post<{ id: string; download_count: number }>(`/documents/${encodeURIComponent(doc.id)}/download`);
        downloadCount = result.download_count;
      } catch (error) {
        console.error("Failed to record document download:", error);
      }
      setDocuments((prev) =>
        prev.map((d) => (d.id === doc.id ? { ...d, download_count: downloadCount } : d))
      );
      if (selectedDocId === doc.id) {
        setSelectedDoc((prev) => (prev ? { ...prev, download_count: downloadCount } : null));
      }
    },
    [selectedDocId, setSelectedDoc]
  );

  const handleCopyLink = useCallback((doc: Document) => {
    if (doc.file_url) {
      navigator.clipboard.writeText(doc.file_url);
      toast(appUiText("Link Copied"), appUiText("Document link copied to your clipboard."), "success");
    } else {
      toast(appUiText("Link"), appUiText("No link available for this document."), "error");
    }
  }, []);

  return {
    documents,
    setDocuments,
    folders,
    setFolders,
    loading,
    loadData,
    handleDownload,
    handleCopyLink,
  };
}
