import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { AttachmentDropzone } from "./AttachmentDropzone";
import type { CapturedLocation } from "../../shared/checkInFlow";

interface ConfirmStepProps {
  employeeName: string;
  checkout?: boolean;
  checkInTime?: string;
  location: CapturedLocation | null;
  reason: string;
  attachment: File | null;
  attachmentError: string | null;
  onAttachment: (file: File | null) => void;
  onRejectAttachment: (message: string) => void;
  /** Jump back to a step to fix the value shown on that row. */
  onEditStep: (step: 1 | 2) => void;
  disabled?: boolean;
}

function SummaryRow({
  iconClass,
  value,
  onEdit,
}: Readonly<{
  iconClass: string;
  value: string;
  onEdit: () => void;
}>) {
  const $ui = useAppUiText();
  return (
    <div className="flex items-start gap-3 border-b border-border px-3.5 py-3 text-sm last:border-b-0">
      <i aria-hidden="true" className={`${iconClass} mt-0.5 shrink-0 text-muted-foreground`} />
      <span className="min-w-0 flex-1 break-words text-foreground">{value}</span>
      <button
        type="button"
        onClick={onEdit}
        className="shrink-0 cursor-pointer text-xs font-medium text-primary hover:underline"
      >
        {$ui("Edit")}
      </button>
    </div>
  );
}

export function ConfirmStep({
  employeeName,
  checkout = false,
  checkInTime,
  location,
  reason,
  attachment,
  attachmentError,
  onAttachment,
  onRejectAttachment,
  onEditStep,
  disabled = false,
}: ConfirmStepProps) {
  const $ui = useAppUiText();
  const locationLabel = location
    ? location.address || `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`
    : "—";

  return (
    <div className="space-y-4">
      <h2 className="text-[17px] font-semibold text-foreground">{$ui("Review")}</h2>

      <AttachmentDropzone
        file={attachment}
        onSelect={(file) => {
          onRejectAttachment("");
          onAttachment(file);
        }}
        onReject={onRejectAttachment}
        disabled={disabled}
      />

      {attachmentError && (
        <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {$ui(attachmentError)}
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-border">
        <SummaryRow
          iconClass="ri-map-pin-line text-base"
          value={locationLabel}
          onEdit={() => onEditStep(1)}
        />
        <SummaryRow
          iconClass="ri-align-left text-base"
          value={reason || "—"}
          onEdit={() => onEditStep(2)}
        />
        {checkout && checkInTime && (
          <div className="flex items-start gap-3 border-t border-border px-3.5 py-3 text-sm">
            <i aria-hidden="true" className="ri-login-box-line mt-0.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 break-words text-foreground">
              <span className="block text-[11px] text-muted-foreground">{$ui("Checked in at")}</span>
              {checkInTime}
            </span>
          </div>
        )}
        {!checkout && (
          <div className="flex items-start gap-3 border-t border-border px-3.5 py-3 text-sm">
            <i aria-hidden="true" className="ri-user-line mt-0.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 break-words text-foreground">{employeeName}</span>
          </div>
        )}
      </div>
    </div>
  );
}
