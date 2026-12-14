import { useStorageImage } from "@/hooks/useStorageImage";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { TopLayerDialog } from "@/shared/components/ui/TopLayerDialog";
import { resolvePreviewUrl } from "@/shared/lib/attachmentFile";
import { memo, useEffect, useState } from "react";

interface WarningFileViewerModalProps {
  url: string | null;
  fileName: string | null;
  onClose: () => void;
}

function getWarningFileIcon(isImage: boolean, isPdf: boolean): string {
  if (isImage) return "ri-image-line";
  return isPdf ? "ri-file-pdf-line" : "ri-file-text-line";
}

export const WarningFileViewerModal = memo(function WarningFileViewerModal({
  url,
  fileName,
  onClose,
}: Readonly<WarningFileViewerModalProps>) {
  const $ui = useAppUiText();
  const signedUrl = useStorageImage(url);
  const [useGoogleFallback, setUseGoogleFallback] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  const effectiveUrl = resolvePreviewUrl(url, signedUrl);

  useEffect(() => {
    setUseGoogleFallback(false);
    setFailedImageUrl(null);
  }, [url, effectiveUrl]);

  const cleanName = fileName || "Attachment Document";
  const ext = (cleanName.split(".").pop() || "").toLowerCase();

  const isImage = ["jpg", "jpeg", "png", "webp", "gif", "svg"].includes(ext);
  const isPdf = ext === "pdf";
  const isOffice = ["xls", "xlsx", "doc", "docx", "ppt", "pptx", "csv"].includes(ext);

  const getOfficeViewerUrl = (rawUrl: string) => {
    if (useGoogleFallback) {
      return `https://docs.google.com/viewer?url=${encodeURIComponent(rawUrl)}&embedded=true`;
    }
    return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(rawUrl)}`;
  };

  const renderViewerBody = () => {
    if (!effectiveUrl) {
      return (
        <div className="flex flex-col items-center gap-2 text-muted-foreground">
          <span className="size-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="text-xs font-medium">{$ui("Loading preview...")}</span>
        </div>
      );
    }

    if (isImage) {
      if (failedImageUrl === effectiveUrl) {
        return (
          <div className="flex max-w-sm flex-col items-center gap-3 rounded-xl border border-border bg-white p-6 text-center shadow-sm">
            <i className="ri-image-line text-3xl text-muted-foreground" />
            <p className="text-xs font-medium text-foreground">{$ui("Unable to display image preview.")}</p>
            <a
              href={effectiveUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284c7] px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <i className="ri-external-link-line" aria-hidden="true" />
              <span>{$ui("Open in new tab")}</span>
            </a>
          </div>
        );
      }

      return (
        <img
          key={effectiveUrl}
          src={effectiveUrl}
          alt={cleanName}
          onLoad={() => setFailedImageUrl(null)}
          onError={() => setFailedImageUrl(effectiveUrl)}
          className="max-w-full max-h-full object-contain rounded shadow-md"
        />
      );
    }

    if (isPdf) {
      return (
        <iframe
          src={`${effectiveUrl}#toolbar=1`}
          title={cleanName}
          className="w-full h-full rounded border border-border bg-white"
        />
      );
    }

    if (isOffice) {
      return (
        <div className="w-full h-full flex flex-col">
          <div className="flex items-center justify-between pb-2 text-[11px] text-muted-foreground">
            <span>{$ui("Online Document Viewer")}</span>
            <button
              type="button"
              onClick={() => setUseGoogleFallback(!useGoogleFallback)}
              className="text-sky-600 hover:underline font-semibold cursor-pointer"
            >{$ui("Switch to")}{useGoogleFallback ? $ui("Microsoft Viewer") : $ui("Google Viewer")}
            </button>
          </div>
          <iframe
            src={getOfficeViewerUrl(effectiveUrl)}
            title={cleanName}
            className="w-full flex-1 rounded border border-border bg-white"
          />
        </div>
      );
    }

    return (
      <iframe
        src={effectiveUrl}
        title={cleanName}
        className="w-full h-full rounded border border-border bg-white"
      />
    );
  };

  return (
    <TopLayerDialog
      open={Boolean(url)}
      onClose={onClose}
      ariaLabel={cleanName}
      className="h-[88vh] w-[min(94vw,64rem)] max-h-none max-w-none overflow-hidden rounded-2xl border border-border bg-white shadow-2xl"
    >
      <div className="bg-white w-full h-full overflow-hidden flex flex-col font-sans">
        {/* Header Bar */}
        <div className="px-5 py-3.5 bg-muted border-b border-border flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center text-sm shrink-0 shadow-2xs">
              <i className={getWarningFileIcon(isImage, isPdf)} />
            </span>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-foreground truncate" title={cleanName}>
                {cleanName}
              </h3>
              <p className="text-[11px] text-muted-foreground font-medium">{$ui("Document Preview &bull;")}{ext.toUpperCase() || $ui("FILE")}
              </p>
            </div>
          </div>

          {/* Action Buttons: Save / Download while watching */}
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={effectiveUrl || url || "#"}
              download={cleanName}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0284c7] hover:bg-sky-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-xs"
              title={$ui("Save file to your computer")}
            >
              <i className="ri-download-2-line text-sm" />
              <span>{$ui("Save / Download")}</span>
            </a>

            <a
              href={effectiveUrl || url || "#"}
              target="_blank"
              rel="noreferrer"
              className="w-8 h-8 rounded-lg border border-border hover:bg-accent flex items-center justify-center text-foreground transition-colors cursor-pointer"
              title={$ui("Open in new browser tab")}
            >
              <i className="ri-external-link-line text-sm" />
            </a>

            <button
              type="button"
              onClick={onClose}
              aria-label={$ui("Close viewer")}
              className="w-8 h-8 rounded-lg bg-muted hover:bg-slate-200 text-foreground flex items-center justify-center transition-colors cursor-pointer"
              title={$ui("Close viewer")}
            >
              <i className="ri-close-line text-lg" />
            </button>
          </div>
        </div>

        {/* Content Viewer Body */}
        <div className="flex-1 bg-muted overflow-auto flex items-center justify-center relative p-3 sm:p-5">
          {renderViewerBody()}
        </div>
      </div>
    </TopLayerDialog>
  );
});
