import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { AttachmentDropzone } from "./AttachmentDropzone";
import type { CapturedLocation } from "../../shared/checkInFlow";

interface ConfirmStepProps {
  employeeName: string;
  checkout?: boolean; finishDay?: boolean; checkInTime?: string;
  location: CapturedLocation | null;
  reason: string;
  attachment: File | null;
  confirmed: boolean;
  attachmentError: string | null;
  onAttachment: (file: File | null) => void;
  onRejectAttachment: (message: string) => void;
  onConfirmChange: (confirmed: boolean) => void;
  disabled?: boolean;
}

function SummaryRow({ label, children }: { label: string; children: React.ReactNode }) {
  const $ui = useAppUiText();
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border px-4 py-2.5 last:border-b-0">
      <dt className="shrink-0 text-xs text-muted-foreground">{$ui(label)}</dt>
      <dd className="min-w-0 text-right text-xs font-semibold text-foreground break-words">{children}</dd>
    </div>
  );
}

export function ConfirmStep({
  employeeName, checkout = false, finishDay = false, checkInTime,
  location,
  reason,
  attachment,
  confirmed,
  attachmentError,
  onAttachment,
  onRejectAttachment,
  onConfirmChange,
  disabled = false,
}: ConfirmStepProps) {
  const $ui = useAppUiText();
  const locationLabel = location
    ? location.address || `${location.lat.toFixed(6)}, ${location.lng.toFixed(6)}`
    : "—";

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-foreground">{$ui(checkout ? "Upload & Confirm Check Out" : "Upload & Confirm Check In")}</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {$ui("Attach a supporting file and review the information before submission.")}
        </p>
      </div>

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

      <dl className="overflow-hidden rounded-xl border border-border bg-white">
        {checkout && checkInTime && <SummaryRow label="Checked in at">{checkInTime}</SummaryRow>}
        {checkout && <SummaryRow label="Checkout Time">{$ui("Recorded when you confirm")}</SummaryRow>}
        <SummaryRow label="Employee">{employeeName}</SummaryRow>
        <SummaryRow label="GPS Location">
          {location ? (
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
              <i className="ri-checkbox-circle-line" />
              {$ui("Captured")}
            </span>
          ) : (
            "—"
          )}
        </SummaryRow>
        {location && (
          <SummaryRow label="Coordinates">
            <span className="font-mono text-[11px] font-normal">{locationLabel}</span>
          </SummaryRow>
        )}
        <SummaryRow label="Reason">{reason || "—"}</SummaryRow>
        <SummaryRow label="Attachment">{attachment?.name || $ui("Not selected")}</SummaryRow>
      </dl>

      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-muted/40 p-3">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={disabled}
          onChange={(event) => onConfirmChange(event.target.checked)}
          className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[#0284c7]"
        />
        <span className="text-xs text-foreground">
          {$ui(checkout ? finishDay ? "I confirm the location, reason and evidence are accurate. Complete my daily attendance checkout." : "I confirm the location, reason and evidence are accurate. End my outside session." : "I confirm this Working Outside check-in is accurate and understand it updates my daily attendance.")}
        </span>
      </label>
    </div>
  );
}
