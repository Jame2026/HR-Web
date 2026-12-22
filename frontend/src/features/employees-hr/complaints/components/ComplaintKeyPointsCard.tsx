import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { ComplaintSuggestion } from "../types";

interface ComplaintKeyPointsCardProps {
  item: ComplaintSuggestion;
  onPreviewAttachment: (url: string, name: string) => void;
}

export const ComplaintKeyPointsCard = memo(function ComplaintKeyPointsCard({
  item,
  onPreviewAttachment,
}: ComplaintKeyPointsCardProps) {
  const $ui = useAppUiText();
  const goalText =
    item.subject && item.subject.length > 5
      ? `Improve ${item.subject.toLowerCase()} and organizational outcomes through constructive feedback.`
      : "Improve focus, productivity, and work-life balance through better task management.";

  const fileName = item.attachment_name || "Attachment Document";
  const fileExt = (fileName.split(".").pop() || item.attachment_url?.split("?")[0].split(".").pop() || "FILE").toUpperCase();
  const isPdf = fileExt === "PDF";
  const isImage = ["JPG", "JPEG", "PNG", "WEBP", "GIF", "BMP", "SVG"].includes(fileExt);
  const fileIconClass = isPdf
    ? "bg-rose-50 text-rose-600 border-rose-100"
    : isImage
      ? "bg-emerald-50 text-emerald-600 border-emerald-100"
      : "bg-muted text-muted-foreground border-border";
  const fileIcon = isPdf ? "ri-file-pdf-2-line" : isImage ? "ri-image-line" : "ri-file-text-line";
  const fileLabel = isImage ? "IMG" : fileExt;
  const fileLabelClass = isPdf ? "text-rose-600" : isImage ? "text-emerald-600" : "text-muted-foreground";

  return (
    <div className="space-y-3.5">
      {/* Key Points Card */}
      <div className="bg-white border border-border rounded-xl p-5 shadow-2xs space-y-3">
        <div className="flex items-center gap-2 pb-1">
          <i className="ri-bookmark-line text-sky-600 text-base" />
          <h4 className="text-base font-semibold text-foreground">{$ui("Key Points")}</h4>
        </div>

        {/* 1. Main Goal */}
        <div className="bg-muted border border-border rounded-lg p-3.5 flex items-start gap-3">
          <div className="w-7 h-7 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
            <i className="ri-focus-3-line text-sm" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-foreground mb-1">{$ui("Main Goal")}</div>
            <p className="text-xs text-foreground leading-relaxed">{$ui(goalText)}</p>
          </div>
        </div>

        {/* 2. Key Strategy */}
        <div className="bg-muted border border-border rounded-lg p-3.5 flex items-start gap-3">
          <div className="w-7 h-7 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
            <i className="ri-calendar-todo-line text-sm" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-foreground mb-1">{$ui("Key Strategy")}</div>
            <ul className="text-xs text-foreground space-y-1 list-disc list-inside">
              <li>{$ui("Time blocking")}</li>
              <li>{$ui("Set boundaries")}</li>
              <li>{$ui("Take regular breaks")}</li>
              <li>{$ui("Focus on high-value tasks")}</li>
            </ul>
          </div>
        </div>

        {/* 3. 3-Step Plan */}
        <div className="bg-muted border border-border rounded-lg p-3.5 flex items-start gap-3">
          <div className="w-7 h-7 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
            <i className="ri-settings-4-line text-sm" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-foreground mb-1">{$ui("3-Step Plan")}</div>
            <ol className="text-xs text-foreground space-y-1 list-decimal list-inside">
              <li>{$ui("Micro-Blocking")}</li>
              <li>{$ui("Boundary Control")}</li>
              <li>{$ui("Delegation & Focus")}</li>
            </ol>
          </div>
        </div>

        {/* 4. Follow-up Needed */}
        <div className="bg-amber-50/70 border border-amber-200/80 rounded-lg p-3.5 flex items-start gap-3">
          <div className="w-7 h-7 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <i className="ri-user-smile-line text-sm" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-amber-800 mb-1">{$ui("Follow-up Needed")}</div>
            <p className="text-xs text-amber-700 leading-relaxed">
              {item.remark || $ui("Tell us more about your profession, team structure, and the tools/calendar you use.")}
            </p>
          </div>
        </div>
      </div>

      {/* Attachment Card */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3 text-sm font-semibold text-foreground">
          <i className="ri-attachment-2 text-primary text-base" aria-hidden="true" />
          <span>{$ui("Attachments")}</span>
        </div>

        <div>
          {item.attachment_url ? (
            <div className="flex items-center justify-between gap-3 bg-muted/20 px-4 py-3">
              <button
                type="button"
                onClick={() => onPreviewAttachment(item.attachment_url!, fileName)}
                title={$ui("Click to preview document")}
                className="group flex min-w-0 items-center gap-3 text-left cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                <div className={`flex size-10 shrink-0 items-center justify-center rounded-lg border transition-colors ${fileIconClass}`}>
                  <i className={`${fileIcon} text-lg`} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground group-hover:text-sky-700 group-hover:underline transition-colors" title={fileName}>
                    {fileName}
                  </p>
                  <p className={`text-xs font-semibold uppercase ${fileLabelClass}`}>
                    {fileLabel}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onPreviewAttachment(item.attachment_url!, fileName)}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-sky-300 bg-white px-3.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
              >
                <i className="ri-external-link-line text-sm" aria-hidden="true" />
                <span>{$ui("View")}</span>
              </button>
            </div>
          ) : (
            <div className="bg-muted/20 px-4 py-6 text-center text-xs text-muted-foreground">
              {$ui("No file attached")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
