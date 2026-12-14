import { useStorageImage } from "@/hooks/useStorageImage";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { TopLayerDialog } from "@/shared/components/ui/TopLayerDialog";
import { resolvePreviewUrl } from "@/shared/lib/attachmentFile";
import { memo, useState, useEffect, useMemo } from "react";
import { CandidateCvHeader } from "./cv-preview/CandidateCvHeader";
import { CandidateCvVisualViewer } from "./cv-preview/CandidateCvVisualViewer";
import { CandidateCvOcrTextTab } from "./cv-preview/CandidateCvOcrTextTab";

export interface CandidateCvPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateName?: string;
  position?: string;
  appliedDate?: string;
  fileUrl?: string | null;
  fileName?: string;
  fileObj?: File | null;
  rawText?: string | null;
}

export const CandidateCvPreviewModal = memo(function CandidateCvPreviewModal({
  isOpen,
  onClose,
  candidateName,
  position,
  appliedDate,
  fileUrl,
  fileName,
  fileObj,
  rawText,
}: Readonly<CandidateCvPreviewModalProps>) {
  const $ui = useAppUiText();
  const signedFileUrl = useStorageImage(isOpen ? fileUrl : null);
  const [activeTab, setActiveTab] = useState<"visual" | "text">("visual");
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [imageScale, setImageScale] = useState(1);
  const [imageRotate, setImageRotate] = useState(0);

  // Manage object URL for local File instances
  useEffect(() => {
    if (fileObj) {
      const url = URL.createObjectURL(fileObj);
      setBlobUrl(url);
      return () => {
        URL.revokeObjectURL(url);
      };
    } else {
      setBlobUrl(null);
    }
  }, [fileObj]);

  const resolvedUrl = blobUrl || resolvePreviewUrl(fileUrl, signedFileUrl);
  const resolvedName = fileName || fileObj?.name || (candidateName ? `${candidateName}_CV` : "Candidate_CV.pdf");

  const fileType = useMemo(() => {
    const extMatch = /\.([a-zA-Z0-9]+)(\?.*)?$/.exec(resolvedName);
    const ext = extMatch ? extMatch[1].toLowerCase() : "";
    if (["pdf"].includes(ext)) return "pdf";
    if (["png", "jpg", "jpeg", "webp", "gif", "bmp"].includes(ext)) return "image";
    if (["docx", "doc", "rtf", "odt"].includes(ext)) return "docx";
    if (["txt", "md", "csv"].includes(ext)) return "text";
    return "other";
  }, [resolvedName]);

  // Reset view state when opening or closing a document
  useEffect(() => {
    setImageScale(1);
    setImageRotate(0);
    setActiveTab(isOpen && !resolvedUrl && rawText ? "text" : "visual");
  }, [isOpen, resolvedUrl, rawText]);

  const handleDownload = () => {
    if (!resolvedUrl) return;
    const a = document.createElement("a");
    a.href = resolvedUrl;
    a.download = resolvedName;
    a.target = "_blank";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleOpenExternal = () => {
    if (resolvedUrl) {
      window.open(resolvedUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <TopLayerDialog
      open={isOpen}
      onClose={onClose}
      ariaLabel={resolvedName}
      className="h-[88vh] w-[min(94vw,64rem)] max-h-none max-w-none overflow-hidden rounded-2xl border border-border bg-white shadow-2xl"
    >
      <div className="bg-white w-full h-full flex flex-col overflow-hidden">
        <CandidateCvHeader
          candidateName={candidateName}
          position={position}
          appliedDate={appliedDate}
          resolvedName={resolvedName}
          fileType={fileType}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          rawText={rawText}
          resolvedUrl={resolvedUrl}
          onDownload={handleDownload}
          onOpenExternal={handleOpenExternal}
          onClose={onClose}
        />

        <div className="flex-1 bg-muted relative overflow-hidden flex flex-col">
          {activeTab === "visual" ? (
            <CandidateCvVisualViewer
              fileType={fileType}
              resolvedUrl={resolvedUrl}
              resolvedName={resolvedName}
              imageScale={imageScale}
              imageRotate={imageRotate}
              setImageScale={setImageScale}
              setImageRotate={setImageRotate}
              onDownload={handleDownload}
              onViewText={() => setActiveTab("text")}
              rawText={rawText}
            />
          ) : (
            <CandidateCvOcrTextTab rawText={rawText} />
          )}
        </div>

        <div className="px-5 py-2.5 bg-white border-t border-border flex items-center justify-between text-xs text-muted-foreground shrink-0">
          <div className="flex items-center gap-2">
            <i className="ri-shield-check-line text-emerald-600 text-sm" />
            <span className="font-semibold text-foreground">{$ui("Super Admin & Recruiter Confidential CV Viewer")}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-muted hover:bg-slate-200 font-bold text-foreground text-xs transition-colors cursor-pointer"
          >{$ui("Close Viewer")}</button>
        </div>
      </div>
    </TopLayerDialog>
  );
});
