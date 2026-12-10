import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState } from "react";
import { DEFAULT_REJECTION_REASONS } from "../../constants/documentStatusConfig";

interface RejectDocumentModalProps {
  isOpen: boolean;
  slotTitle: string;
  onClose: () => void;
  onConfirmReject: (reason: string) => void;
}

export function RejectDocumentModal({
  isOpen,
  slotTitle,
  onClose,
  onConfirmReject,
}: RejectDocumentModalProps) {
  const $ui = useAppUiText();
  const [selectedReason, setSelectedReason] = useState(DEFAULT_REJECTION_REASONS[0]);
  const [customReason, setCustomReason] = useState("");

  if (!isOpen) return null;

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const finalReason = customReason.trim() ? customReason.trim() : selectedReason;
    if (!finalReason) return;
    onConfirmReject(finalReason);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="bg-white rounded-sm max-w-md w-full p-6 shadow-2xl border border-border animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div className="flex items-center gap-2 text-rose-600">
            <i className="ri-close-circle-fill text-xl" />
            <h3 className="font-bold text-sm text-foreground">{$ui("Reject Document")}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-sm text-muted-foreground hover:text-foreground hover:bg-accent flex items-center justify-center transition-colors"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <p className="text-xs text-foreground">{$ui("Select or enter the rejection reason for")}<strong className="text-foreground">{$ui(slotTitle)}</strong>{$ui(". The candidate will be notified to re-upload.")}</p>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-foreground uppercase tracking-wider">{$ui("Common Reasons")}</label>
            <div className="flex flex-wrap gap-1.5">
              {DEFAULT_REJECTION_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => {
                    setSelectedReason(reason);
                    setCustomReason("");
                  }}
                  className={`px-2.5 py-1 text-xs rounded-sm font-medium transition-all ${
                    selectedReason === reason && !customReason
                      ? "bg-rose-50 text-rose-700 border border-rose-300 shadow-2xs"
                      : "bg-muted text-foreground border border-border hover:bg-accent"
                  }`}
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-foreground uppercase tracking-wider">{$ui("Or Custom Reason / Note")}</label>
            <textarea
              rows={2}
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder={$ui("e.g., Image unclear, corners cut off. Please upload full page.")}
              className="w-full text-xs p-2.5 rounded-sm border border-border focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-accent rounded-sm transition-colors cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-sm transition-colors cursor-pointer shadow-2xs flex items-center gap-1"
            >
              <i className="ri-close-circle-line text-xs" />
              <span>{$ui("Confirm Rejection")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
