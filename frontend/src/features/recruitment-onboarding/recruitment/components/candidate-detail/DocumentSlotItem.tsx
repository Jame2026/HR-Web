import { confirmAction } from '@/shared/components/ui/confirmation';
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useRef, useState } from "react";
import type { CandidateDocument, DocumentVerificationStatus } from "../../types";
import type { DocumentSlotConfig } from "../../constants/documentPortalConfig";
import { DOCUMENT_STATUS_CONFIG, getDocumentVerificationStatus } from "../../constants/documentStatusConfig";
import { formatDateTime } from "../../hireUtils";
import { formatFileSize } from "../../utils/candidateDocumentUtils";
import { RejectDocumentModal } from "./RejectDocumentModal";

interface DocumentSlotItemProps {
  slot: DocumentSlotConfig;
  doc?: CandidateDocument;
  onUpload: (slot: DocumentSlotConfig, file: File) => Promise<void>;
  onDelete: (url: string, slotKey?: string) => void;
  onUpdateStatus?: (slotKey: string, status: DocumentVerificationStatus, reason?: string) => Promise<void>;
}

export const DocumentSlotItem = memo(function DocumentSlotItem({
  slot,
  doc,
  onUpload,
  onDelete,
  onUpdateStatus,
}: DocumentSlotItemProps) {
  const $ui = useAppUiText();
  const [uploading, setUploading] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const status = getDocumentVerificationStatus(doc);
  const statusMeta = DOCUMENT_STATUS_CONFIG[status];
  const isUploaded = Boolean(doc?.url);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await onUpload(slot, file);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleVerify = () => onUpdateStatus?.(slot.key, "verified");
  const handleUnderReview = () => onUpdateStatus?.(slot.key, "under_review");
  const handleConfirmReject = async (reason: string) => {
    setRejectModalOpen(false);
    await onUpdateStatus?.(slot.key, "rejected", reason);
  };

  return (
    <div
      className={`p-4 rounded-sm border transition-all ${
        status === "verified"
          ? "bg-emerald-50/40 border-emerald-200/80 shadow-2xs"
          : status === "rejected"
          ? "bg-rose-50/30 border-rose-200/80 shadow-2xs"
          : isUploaded
          ? "bg-blue-50/20 border-blue-200/60"
          : "bg-white border-border hover:border-input"
      }`}
    >
      <input ref={fileInputRef} type="file" accept={slot.accept} onChange={handleFileChange} className="hidden" />

      {/* Header with Slot Title and Status Pill */}
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-sm ${slot.bg} ${slot.color} border ${slot.border} flex items-center justify-center font-black text-base shrink-0`}>
            <i className={slot.icon} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-xs font-bold text-foreground truncate">{slot.title}</h4>
              <span className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded border ${slot.required ? "text-rose-700 bg-rose-50 border-rose-200" : "text-muted-foreground bg-muted border-border"}`}>
                {slot.required ? $ui("Required") : $ui("Optional")}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground truncate mt-0.5">{slot.subtitle}</p>
          </div>
        </div>

        {/* 10.2 Document Status Badge */}
        <span className={`shrink-0 inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-sm border ${statusMeta.badgeBg}`}>
          <i className={`${statusMeta.icon} text-xs`} />
          {$ui(statusMeta.label)}
        </span>
      </div>

      {/* Rejection Reason Banner & Re-upload Callout */}
      {status === "rejected" && doc?.rejection_reason && (
        <div className="mb-2.5 p-2 rounded-sm bg-rose-50 border border-rose-200/80 text-rose-800 text-[11px] flex items-start gap-1.5">
          <i className="ri-error-warning-fill text-rose-600 mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <strong className="font-semibold">{$ui("Rejection Reason:")}</strong> {doc.rejection_reason}
          </div>
        </div>
      )}

      {/* Uploaded File Details & Actions */}
      {isUploaded && doc ? (
        <div className="pt-2 mt-2 border-t border-border flex flex-col gap-2">
          <div className="flex items-center justify-between min-w-0">
            <p className="text-xs font-bold text-foreground truncate" title={doc.name}>
              {doc.name}
            </p>
            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-medium shrink-0 ml-2">
              {doc.size && <span>{$ui(formatFileSize(doc.size))}</span>}
              {doc.uploaded_at && <span>• {$ui(formatDateTime(doc.uploaded_at))}</span>}
            </div>
          </div>

          {/* Action Row */}
          <div className="flex items-center justify-between gap-1 flex-wrap pt-1">
            {/* View / Download / Replace */}
            <div className="flex items-center gap-1">
              <a href={doc.url} target="_blank" rel="noopener noreferrer" className="px-2 py-1 bg-white hover:bg-accent text-foreground border border-border text-xs font-bold rounded-sm transition-colors flex items-center gap-1" title={$ui("View document")}>
                <i className="ri-eye-line text-xs text-primary" />
                <span>{$ui("View")}</span>
              </a>
              <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading} className="px-2 py-1 bg-white hover:bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold rounded-sm transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50">
                <i className="ri-refresh-line text-xs text-blue-600" />
                <span>{status === "rejected" ? $ui("Re-upload") : $ui("Replace")}</span>
              </button>
              <button type="button" onClick={async () => await confirmAction({ message: appUiText("Remove \"{{value0}}\"?", { value0: (slot.title) }), style: 'popover', tone: 'danger', confirmLabel: 'Remove' }) && onDelete(doc.url, slot.key)} className="w-6 h-6 text-muted-foreground hover:text-rose-600 rounded-sm flex items-center justify-center transition-colors cursor-pointer" title={$ui("Delete document")}>
                <i className="ri-delete-bin-line text-xs" />
              </button>
            </div>

            {/* HR Review Status Controls */}
            {onUpdateStatus && (
              <div className="flex items-center gap-1">
                {status !== "verified" && (
                  <button type="button" onClick={handleVerify} className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-sm transition-colors cursor-pointer flex items-center gap-1">
                    <i className="ri-check-line text-xs text-emerald-600" />
                    <span>{$ui("Verify")}</span>
                  </button>
                )}
                {status !== "under_review" && status !== "verified" && (
                  <button type="button" onClick={handleUnderReview} className="px-2 py-1 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 text-xs font-bold rounded-sm transition-colors cursor-pointer">{$ui("Review")}</button>
                )}
                {status !== "rejected" && (
                  <button type="button" onClick={() => setRejectModalOpen(true)} className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-sm transition-colors cursor-pointer flex items-center gap-1">
                    <i className="ri-close-line text-xs text-rose-600" />
                    <span>{$ui("Reject")}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="pt-2">
          <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading} className="w-full py-2 bg-muted hover:bg-blue-50/70 border border-dashed border-input hover:border-blue-400 text-foreground hover:text-primary rounded-sm text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50">
            {uploading ? (
              <div className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-sm animate-spin" />
            ) : (
              <>
                <i className="ri-upload-cloud-2-line text-sm text-primary" />
                <span>{$ui("Upload")}{" "}{slot.title}</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Rejection Reason Modal */}
      <RejectDocumentModal
        isOpen={rejectModalOpen}
        slotTitle={slot.title}
        onClose={() => setRejectModalOpen(false)}
        onConfirmReject={handleConfirmReject}
      />
    </div>
  );
});
