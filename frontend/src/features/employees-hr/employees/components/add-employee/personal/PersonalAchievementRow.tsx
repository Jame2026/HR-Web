import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { HistoryEntry, HistoryField } from "./HistoryEntry";
import { memo, useRef } from "react";
import { getCurrentYearPlaceholder } from "@/components/common/datePlaceholders";
import type { EmployeeAchievementItem } from "../../../types";

interface Props {
  ach: EmployeeAchievementItem;
  idx: number;
  uploading: boolean;
  onUpdateField: (idx: number, field: keyof EmployeeAchievementItem, val: string) => void;
  onRemove: (idx: number) => void;
  onUploadFile: (file: File, idx: number) => void;
}

export const PersonalAchievementRow = memo(function PersonalAchievementRow({
  ach,
  idx,
  uploading,
  onUpdateField,
  onRemove,
  onUploadFile,
}: Props) {
  const $ui = useAppUiText();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isWebUrl =
    Boolean(ach.attachment) &&
    !ach.attachment?.includes("amazonaws.com") &&
    (ach.attachment?.startsWith("http") || ach.attachment?.includes("."));

  const targetHref =
    ach.attachment?.startsWith("http")
      ? ach.attachment
      : `https://${ach.attachment}`;

  return (
    <HistoryEntry title={$ui("Achievement")} index={idx} onRemove={() => onRemove(idx)}>
      <HistoryField label={$ui("Title")}>
        <input
          type="text"
          value={ach.title}
          onChange={(e) => onUpdateField(idx, "title", e.target.value)}
          placeholder={$ui("Achievement Title")}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs font-medium focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Year")}>
        <input
          type="number"
          value={ach.year_awarded}
          onChange={(e) => onUpdateField(idx, "year_awarded", e.target.value)}
          placeholder={getCurrentYearPlaceholder()}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs font-mono focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Country")}>
        <input
          type="text"
          value={ach.country}
          onChange={(e) => onUpdateField(idx, "country", e.target.value)}
          placeholder={$ui("Country")}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Program / System Name")}>
        <input
          type="text"
          value={ach.program_name}
          onChange={(e) => onUpdateField(idx, "program_name", e.target.value)}
          placeholder={$ui("Program Name / System")}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Organizer / Issuer")}>
        <input
          type="text"
          value={ach.organizer_name}
          onChange={(e) => onUpdateField(idx, "organizer_name", e.target.value)}
          placeholder={$ui("Organizer Name")}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Remark")} wide>
        <textarea rows={2}
          value={ach.remark}
          onChange={(e) => onUpdateField(idx, "remark", e.target.value)}
          placeholder={$ui("Remark")}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Live URL / Attachment")} wide>
        {uploading ? (
          <div className="flex items-center gap-1.5 text-blue-600 text-[10px] font-bold py-1">
            <i className="ri-loader-4-line animate-spin text-sm" />
            <span>{$ui("Uploading S3...")}</span>
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <input
              type="text"
              value={ach.attachment || ""}
              onChange={(e) => onUpdateField(idx, "attachment", e.target.value)}
              placeholder={$ui("https://... or upload")}
              className="w-full px-2 py-1 rounded-lg border border-border bg-white text-[11px] focus:outline-none focus:border-primary"
              title={$ui("Enter website, system, app URL, or upload file")}
            />

            {/* Hidden file input */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadFile(file, idx);
              }}
              className="hidden"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-1 rounded-md border border-border hover:bg-accent text-foreground shrink-0 cursor-pointer transition-colors"
              title={$ui("Upload Certificate / Document to S3")}
            >
              <i className="ri-upload-cloud-line text-xs" />
            </button>

            {ach.attachment && (
              <a
                href={targetHref}
                target="_blank"
                rel="noreferrer"
                className="p-1 rounded-md bg-blue-50 text-primary hover:bg-blue-100 shrink-0 inline-flex items-center"
                title={isWebUrl ? $ui("Visit Website / App") : $ui("View S3 File")}
              >
                <i className={isWebUrl ? "ri-global-line text-xs" : "ri-external-link-line text-xs"} />
              </a>
            )}
          </div>
        )}
      </HistoryField>
    </HistoryEntry>
  );
});
